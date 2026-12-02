const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Auth = require("../model/auth");
const User = require("../model/user");
const {
  ROLES,
  PERMISSIONS,
  ALL_PERMISSIONS,
  LIMITED_ADMIN_PERMISSIONS,
  SUPERADMIN_PERMISSIONS,
  normalizePermissions,
  permissionsForRole,
} = require("../utils/permissions");

const publicAdmin = (doc) => {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  delete obj.password;
  delete obj.SearchEmail;
  delete obj.__v;
  return obj;
};

const listPermissionCatalog = (_req, res) => {
  res.status(200).json({
    roles: Object.values(ROLES),
    permissions: ALL_PERMISSIONS,
    defaults: {
      superadmin: SUPERADMIN_PERMISSIONS,
      admin: LIMITED_ADMIN_PERMISSIONS,
    },
  });
};

const listAdmins = async (_req, res) => {
  try {
    const admins = await Auth.find({
      $or: [
        { isAdmin: true },
        { role: { $in: [ROLES.ADMIN, ROLES.SUPERADMIN] } },
      ],
    })
      .select("-password -SearchEmail -__v")
      .sort({ role: -1, createdAt: 1 })
      .lean();

    res.status(200).json({
      admins,
      total: admins.length,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

/**
 * Superadmin creates / assigns another admin with custom permissions.
 * Body: { userName, email, password, role?: 'admin', permissions?: string[] }
 */
const createAdmin = async (req, res) => {
  try {
    const {
      userName,
      email,
      password,
      role = ROLES.ADMIN,
      permissions,
    } = req.body;

    if (!userName || !email || !password) {
      return res
        .status(400)
        .json({ error: "userName, email, and password are required" });
    }

    if (![ROLES.ADMIN, ROLES.SUPERADMIN].includes(role)) {
      return res.status(400).json({ error: "role must be admin or superadmin" });
    }

    // Only an existing superadmin can create another superadmin
    if (role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
      return res
        .status(403)
        .json({ error: "Only superadmin can create another superadmin" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const existing = await Auth.findOne({
      $or: [{ email: normalizedEmail }, { SearchEmail: normalizedEmail }],
    });
    if (existing) {
      return res.status(400).json({ error: "Email is already in use" });
    }

    const hash = bcrypt.hashSync(password, bcrypt.genSaltSync(10));
    const finalPermissions = permissionsForRole(role, permissions);

    const admin = await Auth.create({
      userName,
      email: normalizedEmail,
      SearchEmail: normalizedEmail,
      password: hash,
      isAdmin: true,
      role,
      permissions: finalPermissions,
      token: "",
    });

    res.status(201).json({
      message: "Admin created successfully",
      admin: publicAdmin(admin),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

/**
 * Update an admin's role/permissions (superadmin only).
 * Cannot demote the last remaining superadmin.
 */
const updateAdminPermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { role, permissions, userName } = req.body;

    const admin = await Auth.findById(id);
    if (!admin || (!admin.isAdmin && admin.role === ROLES.CLIENT)) {
      return res.status(404).json({ error: "Admin not found" });
    }

    if (role && ![ROLES.ADMIN, ROLES.SUPERADMIN].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    if (role === ROLES.ADMIN || (role === undefined && admin.role !== ROLES.SUPERADMIN)) {
      // Demoting / keeping as limited admin
      if (admin.role === ROLES.SUPERADMIN) {
        const superCount = await Auth.countDocuments({ role: ROLES.SUPERADMIN });
        if (superCount <= 1 && role === ROLES.ADMIN) {
          return res
            .status(400)
            .json({ error: "Cannot demote the last superadmin" });
        }
      }
    }

    if (userName) admin.userName = userName;
    if (role) admin.role = role;
    if (permissions) {
      if (admin.role === ROLES.SUPERADMIN || role === ROLES.SUPERADMIN) {
        admin.permissions = [...SUPERADMIN_PERMISSIONS];
      } else {
        admin.permissions = normalizePermissions(permissions);
        if (admin.permissions.length === 0) {
          admin.permissions = [...LIMITED_ADMIN_PERMISSIONS];
        }
      }
    } else if (role) {
      admin.permissions = permissionsForRole(role);
    }

    admin.isAdmin = true;
    // Force re-login so JWT picks up new claims
    admin.token = "";
    await admin.save();

    res.status(200).json({
      message: "Admin permissions updated (admin must log in again)",
      admin: publicAdmin(admin),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

/**
 * Promote an existing Auth/client account to admin with given permissions.
 */
const assignAdminRole = async (req, res) => {
  try {
    const { email, role = ROLES.ADMIN, permissions } = req.body;
    if (!email) {
      return res.status(400).json({ error: "email is required" });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const account = await Auth.findOne({
      $or: [{ email: normalizedEmail }, { SearchEmail: normalizedEmail }],
    });
    if (!account) {
      return res.status(404).json({ error: "Account not found" });
    }

    if (role === ROLES.SUPERADMIN && req.user.role !== ROLES.SUPERADMIN) {
      return res
        .status(403)
        .json({ error: "Only superadmin can assign superadmin" });
    }

    if (![ROLES.ADMIN, ROLES.SUPERADMIN].includes(role)) {
      return res.status(400).json({ error: "Invalid role" });
    }

    account.role = role;
    account.isAdmin = true;
    account.permissions = permissionsForRole(role, permissions);
    account.token = "";
    await account.save();

    res.status(200).json({
      message: "Admin role assigned (user must log in again)",
      admin: publicAdmin(account),
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

/**
 * Engine / device identity for MQTT binding.
 * Returns the water-user Mongo id + topic + a signed engine token.
 * Requires permission: engine:token (superadmin has it by default).
 */
const getEngineToken = async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await User.findById(userId).select(
      "_id userName email roomNumber building status limit"
    );
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    const engineToken = jwt.sign(
      {
        type: "engine",
        userId: String(user._id),
        issuedBy: req.user._id,
      },
      process.env.kEY_ENCRYPT,
      { expiresIn: process.env.ENGINE_TOKEN_TTL || "365d" }
    );

    const topicPrefix = process.env.MQTT_TOPIC_PREFIX || "WaterApp/Data";

    res.status(200).json({
      userId: user._id,
      userName: user.userName,
      email: user.email,
      mqttTopic: `${topicPrefix}/${user._id}`,
      engineToken,
      note: "Configure the meter/engine with this userId / mqttTopic / engineToken",
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

module.exports = {
  listPermissionCatalog,
  listAdmins,
  createAdmin,
  updateAdminPermissions,
  assignAdminRole,
  getEngineToken,
  PERMISSIONS,
};

const auth = require("../model/auth");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const validator = require("validator");
const User = require("../model/user");
const {
  ROLES,
  permissionsForRole,
  isAdminRole,
} = require("../utils/permissions");
require("dotenv").config();

const buildAccessToken = (user) => {
  const role =
    user.role ||
    (user.isAdmin ? ROLES.ADMIN : ROLES.CLIENT);
  const permissions =
    Array.isArray(user.permissions) && user.permissions.length
      ? user.permissions
      : permissionsForRole(role);

  return jwt.sign(
    {
      _id: user._id,
      isAdmin: Boolean(user.isAdmin || role !== ROLES.CLIENT),
      role,
      permissions,
    },
    process.env.kEY_ENCRYPT
  );
};

const ensureRoleFields = async (user) => {
  let changed = false;

  if (!user.role) {
    // Legacy admins become limited admin; seed promotes the known superadmin email.
    user.role = user.isAdmin ? ROLES.ADMIN : ROLES.CLIENT;
    changed = true;
  }

  if (user.isAdmin && user.role === ROLES.CLIENT) {
    user.role = ROLES.ADMIN;
    changed = true;
  }

  const expected = permissionsForRole(user.role, user.permissions);
  const current = Array.isArray(user.permissions) ? user.permissions : [];
  if (
    user.role !== ROLES.CLIENT &&
    (current.length === 0 ||
      (user.role === ROLES.SUPERADMIN && current.length < expected.length))
  ) {
    user.permissions = expected;
    changed = true;
  }

  if (user.role === ROLES.SUPERADMIN || user.role === ROLES.ADMIN) {
    if (!user.isAdmin) {
      user.isAdmin = true;
      changed = true;
    }
  }

  if (changed) {
    await user.save();
  }

  return user;
};

const register = async (req, res) => {
  var salt = bcrypt.genSaltSync(10);
  var hash = bcrypt.hashSync(req.body.password, salt);
  const email = req.body.email;

  if (!validator.isEmail(email)) {
    return res.status(400).json({ error: "Invalid email address" });
  }

  const wantsAdmin = Boolean(req.body.isAdmin);
  const role = wantsAdmin ? ROLES.ADMIN : ROLES.CLIENT;

  const adduser = new auth({
    email: req.body.email,
    SearchEmail: String(req.body.email).toLowerCase(),
    password: hash,
    userName: req.body.userName,
    isAdmin: wantsAdmin,
    role,
    permissions: permissionsForRole(role, req.body.permissions),
    token: "",
  });

  try {
    const emailexist = await auth.findOne({ email });

    if (emailexist) {
      return res.status(401).json("email already exist");
    }
    const saveduser = await adduser.save();
    res.status(201).json(saveduser);
  } catch (error) {
    res.status(400).json(error);
  }
};

const login = async (req, res) => {
  try {
    let fromAuth = true;
    let user = await auth.findOne({ email: req.body.email });
    if (!user) {
      fromAuth = false;
      user = await User.findOne({ email: req.body.email });

      if (!user) {
        return res.status(404).json({ msg: "email not valid" });
      }
    }

    const isPassword = await bcrypt.compare(req.body.password, user.password);
    if (!isPassword) {
      return res.status(401).json({ msg: "password not valid" });
    }

    // Only Auth documents get role upgrades / token persistence
    if (fromAuth) {
      user = await ensureRoleFields(user);
    }

    let token;
    if (user.token && user.token !== "") {
      // Refresh claims if role/permissions changed since token was issued
      try {
        const decoded = jwt.verify(user.token, process.env.kEY_ENCRYPT);
        const role = user.role || (user.isAdmin ? ROLES.ADMIN : ROLES.CLIENT);
        const perms =
          Array.isArray(user.permissions) && user.permissions.length
            ? user.permissions
            : permissionsForRole(role);
        const sameRole = decoded.role === role;
        const samePerms =
          Array.isArray(decoded.permissions) &&
          decoded.permissions.length === perms.length &&
          decoded.permissions.every((p) => perms.includes(p));
        if (sameRole && samePerms && decoded.isAdmin === Boolean(user.isAdmin)) {
          token = user.token;
        } else {
          token = buildAccessToken(user);
          user.token = token;
          await user.save();
        }
      } catch (_) {
        token = buildAccessToken(user);
        user.token = token;
        await user.save();
      }
    } else {
      token = buildAccessToken(user);
      user.token = token;
      await user.save();
    }

    const {
      __v,
      password,
      SearchEmail,
      ...other
    } = user._doc;

    res.header("access_token", token).send({
      role: "authenticated",
      user: {
        ...other,
        token,
        isAdmin: Boolean(other.isAdmin),
        role: other.role || (other.isAdmin ? ROLES.ADMIN : ROLES.CLIENT),
        permissions:
          other.permissions ||
          permissionsForRole(
            other.role || (other.isAdmin ? ROLES.ADMIN : ROLES.CLIENT)
          ),
      },
    });
  } catch (error) {
    console.error("login error:", error);
    return res.status(400).json({ msg: "error in login" });
  }
};

const logOut = async (req, res) => {
  try {
    const { id } = req.params;

    const updatedUser = await auth.findByIdAndUpdate(
      id,
      { token: "" },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(404).json({ message: "User not found" });
    }

    res.status(200).json({ message: "Token reset successfully" });
  } catch (error) {
    res.status(500).json({ message: "Server error", error });
  }
};

const verfiyUser = async (req, res) => {
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ message: "Token is required" });
  }

  try {
    const user = await auth.findOne({ token });

    if (!user) {
      return res.status(404).json({ role: "not authenticated" });
    }

    await ensureRoleFields(user);

    const { __v, updatedAt, password, SearchEmail, ...other } = user._doc;

    res.status(200).json({
      role: "authenticated",
      other: {
        ...other,
        isAdmin: Boolean(other.isAdmin),
        adminRole: other.role,
        permissions: other.permissions || [],
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error", error });
  }
};

module.exports = { login, register, logOut, verfiyUser, buildAccessToken };

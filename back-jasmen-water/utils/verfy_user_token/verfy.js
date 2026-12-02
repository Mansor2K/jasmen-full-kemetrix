const jwt = require("jsonwebtoken");
const Auth = require("../../model/auth");
const {
  hasPermission,
  isAdminRole,
  ROLES,
  permissionsForRole,
} = require("../permissions");

const attachLiveAdminClaims = async (req) => {
  // Prefer live DB claims so permission changes apply without forced re-login
  try {
    const live = await Auth.findById(req.user._id).select(
      "isAdmin role permissions email userName"
    );
    if (live) {
      req.user.isAdmin = live.isAdmin;
      req.user.role = live.role || (live.isAdmin ? ROLES.ADMIN : ROLES.CLIENT);
      req.user.permissions =
        live.permissions && live.permissions.length
          ? live.permissions
          : permissionsForRole(req.user.role);
      req.user.email = live.email;
      req.user.userName = live.userName;
    }
  } catch (_) {
    /* keep JWT claims */
  }
};

const verfiyToken = (req, res, next) => {
  const token = req.header("access_token");

  if (!token) {
    return res.status(400).json("access denied");
  }
  try {
    const verfied = jwt.verify(token, process.env.kEY_ENCRYPT);
    req.user = verfied;
    next();
  } catch (error) {
    return res.status(401).json("invalid token");
  }
};

const verfiyUser = (req, res, next) => {
  verfiyToken(req, res, async () => {
    await attachLiveAdminClaims(req);
    if (req.user._id || isAdminRole(req.user)) {
      next();
    } else {
      res.status(402).json("you are  not autherized");
    }
  });
};

const verfiyAdmin = (req, res, next) => {
  verfiyToken(req, res, async () => {
    await attachLiveAdminClaims(req);
    if (isAdminRole(req.user)) {
      next();
    } else {
      res.status(403).json("you are  not autherized as admin");
    }
  });
};

/**
 * Require a specific permission (or superadmin).
 * Usage: router.post(..., verfiyPermission(PERMISSIONS.USERS_WRITE), handler)
 */
const verfiyPermission = (permission) => (req, res, next) => {
  verfiyToken(req, res, async () => {
    await attachLiveAdminClaims(req);
    if (!isAdminRole(req.user)) {
      return res.status(403).json("you are  not autherized as admin");
    }
    if (!hasPermission(req.user, permission)) {
      return res.status(403).json({
        error: "Missing permission",
        required: permission,
        role: req.user.role,
      });
    }
    next();
  });
};

const verfiySuperAdmin = (req, res, next) => {
  verfiyToken(req, res, async () => {
    await attachLiveAdminClaims(req);
    if (req.user.role === ROLES.SUPERADMIN) {
      next();
    } else {
      res.status(403).json({
        error: "Super admin only",
        role: req.user.role || "unknown",
      });
    }
  });
};

module.exports = {
  verfiyUser,
  verfiyToken,
  verfiyAdmin,
  verfiyPermission,
  verfiySuperAdmin,
};

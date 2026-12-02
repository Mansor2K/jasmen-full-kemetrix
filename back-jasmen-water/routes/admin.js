const express = require("express");
const {
  listPermissionCatalog,
  listAdmins,
  createAdmin,
  updateAdminPermissions,
  assignAdminRole,
  getEngineToken,
} = require("../controller/admins");
const {
  verfiyAdmin,
  verfiyPermission,
  verfiySuperAdmin,
} = require("../utils/verfy_user_token/verfy");
const { PERMISSIONS } = require("../utils/permissions");

const router = express.Router();

router.get(
  "/permissions",
  verfiyAdmin,
  listPermissionCatalog
);

router.get(
  "/GetAdmins",
  verfiyPermission(PERMISSIONS.ADMINS_MANAGE),
  listAdmins
);

router.post(
  "/CreateAdmin",
  verfiyPermission(PERMISSIONS.ADMINS_MANAGE),
  createAdmin
);

router.patch(
  "/UpdateAdmin/:id",
  verfiyPermission(PERMISSIONS.ADMINS_MANAGE),
  updateAdminPermissions
);

router.post(
  "/AssignAdminRole",
  verfiyPermission(PERMISSIONS.ADMINS_MANAGE),
  assignAdminRole
);

router.get(
  "/GetEngineToken/:userId",
  verfiyPermission(PERMISSIONS.ENGINE_TOKEN),
  getEngineToken
);

// Convenience alias reserved for superadmin-only operations if needed later
router.get("/me/super", verfiySuperAdmin, (req, res) => {
  res.status(200).json({
    ok: true,
    role: req.user.role,
    permissions: req.user.permissions,
  });
});

module.exports = router;

/**
 * Admin permission catalog.
 * Clients have role "client" and an empty permissions list.
 */

const ROLES = {
  CLIENT: "client",
  ADMIN: "admin",
  SUPERADMIN: "superadmin",
};

const PERMISSIONS = {
  USERS_READ: "users:read",
  USERS_WRITE: "users:write",
  USERS_DELETE: "users:delete",
  BUILDINGS_READ: "buildings:read",
  BUILDINGS_WRITE: "buildings:write",
  BUILDINGS_DELETE: "buildings:delete",
  CONSUMPTION_READ: "consumption:read",
  CONSUMPTION_WRITE: "consumption:write",
  BILLING_WRITE: "billing:write",
  SETTINGS_READ: "settings:read",
  SETTINGS_WRITE: "settings:write",
  DASHBOARD_READ: "dashboard:read",
  ENGINE_TOKEN: "engine:token",
  ADMINS_MANAGE: "admins:manage",
};

const ALL_PERMISSIONS = Object.values(PERMISSIONS);

/** Default permissions for a limited admin (no engine token / no admin management). */
const LIMITED_ADMIN_PERMISSIONS = [
  PERMISSIONS.USERS_READ,
  PERMISSIONS.USERS_WRITE,
  PERMISSIONS.USERS_DELETE,
  PERMISSIONS.BUILDINGS_READ,
  PERMISSIONS.BUILDINGS_WRITE,
  PERMISSIONS.BUILDINGS_DELETE,
  PERMISSIONS.CONSUMPTION_READ,
  PERMISSIONS.CONSUMPTION_WRITE,
  PERMISSIONS.BILLING_WRITE,
  PERMISSIONS.SETTINGS_READ,
  PERMISSIONS.DASHBOARD_READ,
];

const SUPERADMIN_PERMISSIONS = [...ALL_PERMISSIONS];

const normalizePermissions = (perms = []) => {
  const set = new Set(
    (Array.isArray(perms) ? perms : [])
      .map((p) => String(p || "").trim())
      .filter((p) => ALL_PERMISSIONS.includes(p))
  );
  return [...set];
};

const permissionsForRole = (role, customPermissions) => {
  if (role === ROLES.SUPERADMIN) return [...SUPERADMIN_PERMISSIONS];
  if (role === ROLES.ADMIN) {
    const custom = normalizePermissions(customPermissions);
    return custom.length ? custom : [...LIMITED_ADMIN_PERMISSIONS];
  }
  return [];
};

const hasPermission = (user, permission) => {
  if (!user) return false;
  if (user.role === ROLES.SUPERADMIN || user.isSuperAdmin === true) return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  return perms.includes(permission);
};

const isAdminRole = (user) =>
  Boolean(
    user &&
      (user.isAdmin === true ||
        user.role === ROLES.ADMIN ||
        user.role === ROLES.SUPERADMIN)
  );

module.exports = {
  ROLES,
  PERMISSIONS,
  ALL_PERMISSIONS,
  LIMITED_ADMIN_PERMISSIONS,
  SUPERADMIN_PERMISSIONS,
  normalizePermissions,
  permissionsForRole,
  hasPermission,
  isAdminRole,
};

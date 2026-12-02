import { useQuery } from "@tanstack/react-query";
import { getCurrentUser } from "../../services/apiAuth";
import { jwtDecode } from "jwt-decode";
import { IS_MOCK_MODE } from "../../utils/constants";

const MOCK_ADMIN_USER = {
  role: "authenticated",
  token: "mock-token",
  type: true,
  id: "mock-admin",
  adminRole: "superadmin",
  permissions: ["*"],
  other: { userName: "Demo Admin", email: "demo@example.com" },
};

function claimsFromToken(token) {
  try {
    const decoded = jwtDecode(token);
    return {
      type: Boolean(decoded?.isAdmin),
      id: decoded?._id,
      adminRole: decoded?.role || (decoded?.isAdmin ? "admin" : "client"),
      permissions: Array.isArray(decoded?.permissions)
        ? decoded.permissions
        : [],
    };
  } catch {
    return { type: false, id: null, adminRole: "client", permissions: [] };
  }
}

export function useUser() {
  const {
    data: user,
    isPending: isLoading,
    error,
  } = useQuery({
    queryKey: ["user"],
    queryFn: async () => {
      if (IS_MOCK_MODE) return MOCK_ADMIN_USER;
      const token = localStorage.getItem("WATER_USER_TOKEN");
      if (!token) {
        return null;
      }
      const claims = claimsFromToken(token);
      const userData = await getCurrentUser();
      const other = userData?.other || {};
      return {
        ...userData,
        token,
        ...claims,
        adminRole: other.adminRole || other.role || claims.adminRole,
        permissions:
          other.permissions?.length > 0 ? other.permissions : claims.permissions,
      };
    },
    retry: false,
  });

  const permissions = user?.permissions || [];
  const hasPermission = (perm) =>
    user?.adminRole === "superadmin" ||
    permissions.includes("*") ||
    permissions.includes(perm);

  return {
    user,
    isLoading,
    isAuthenticated: user?.role === "authenticated",
    type: user?.type,
    id: user?.id,
    adminRole: user?.adminRole,
    permissions,
    hasPermission,
    error,
  };
}

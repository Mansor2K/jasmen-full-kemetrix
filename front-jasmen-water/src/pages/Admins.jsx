import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  createAdmin,
  getAdmins,
  getPermissionCatalog,
} from "../services/apiAdmins";
import { useUser } from "../features/authentication/useUser";
import Heading from "../ui/Heading";
import Button from "../ui/Button";
import Spinner from "../ui/spinner/Spinner";

const DEFAULT_LIMITED = [
  "users:read",
  "users:write",
  "buildings:read",
  "buildings:write",
  "consumption:read",
  "consumption:write",
  "billing:write",
  "dashboard:read",
  "settings:read",
];

function Admins() {
  const { hasPermission } = useUser();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    userName: "",
    email: "",
    password: "",
    role: "admin",
    permissions: DEFAULT_LIMITED,
  });

  const canManage = hasPermission("admins:manage");

  const { data, isPending } = useQuery({
    queryKey: ["admins"],
    queryFn: getAdmins,
    enabled: canManage,
  });

  const { data: catalog } = useQuery({
    queryKey: ["admin-permissions"],
    queryFn: getPermissionCatalog,
    enabled: canManage,
  });

  const { mutate: create, isPending: creating } = useMutation({
    mutationFn: createAdmin,
    onSuccess: () => {
      toast.success("Admin created");
      queryClient.invalidateQueries({ queryKey: ["admins"] });
      setForm({
        userName: "",
        email: "",
        password: "",
        role: "admin",
        permissions: DEFAULT_LIMITED,
      });
    },
    onError: (err) => {
      toast.error(err?.response?.data?.error || "Failed to create admin");
    },
  });

  if (!canManage) {
    return (
      <div className="surface-card p-6">
        <Heading>Admins</Heading>
        <p className="mt-3 text-textColor">
          You do not have permission to manage admin accounts.
        </p>
      </div>
    );
  }

  if (isPending) return <Spinner />;

  const togglePermission = (perm) => {
    setForm((prev) => {
      const has = prev.permissions.includes(perm);
      return {
        ...prev,
        permissions: has
          ? prev.permissions.filter((p) => p !== perm)
          : [...prev.permissions, perm],
      };
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="surface-card p-4">
        <Heading>Admin accounts</Heading>
        <p className="mt-2 text-sm text-textColor/80">
          Superadmin can assign limited admins with selected permissions.
        </p>
      </div>

      <div className="surface-card overflow-x-auto p-4">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className="border-b border-grey-200">
              <th className="p-2">Name</th>
              <th className="p-2">Email</th>
              <th className="p-2">Role</th>
              <th className="p-2">Permissions</th>
            </tr>
          </thead>
          <tbody>
            {(data?.admins || []).map((admin) => (
              <tr key={admin._id} className="border-b border-grey-100">
                <td className="p-2">{admin.userName}</td>
                <td className="p-2">{admin.email}</td>
                <td className="p-2 font-semibold">{admin.role}</td>
                <td className="p-2 text-xs">
                  {(admin.permissions || []).join(", ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="surface-card flex flex-col gap-3 p-4">
        <Heading>Create admin</Heading>
        <input
          className="rounded-lg border border-grey-200 bg-transparent p-3"
          placeholder="Name"
          value={form.userName}
          onChange={(e) => setForm({ ...form, userName: e.target.value })}
        />
        <input
          className="rounded-lg border border-grey-200 bg-transparent p-3"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <input
          className="rounded-lg border border-grey-200 bg-transparent p-3"
          placeholder="Password"
          type="password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <select
          className="rounded-lg border border-grey-200 bg-transparent p-3"
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value })}
        >
          <option value="admin">admin (limited)</option>
          <option value="superadmin">superadmin (full)</option>
        </select>

        {form.role === "admin" && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(catalog?.permissions || DEFAULT_LIMITED).map((perm) => (
              <label key={perm} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.permissions.includes(perm)}
                  onChange={() => togglePermission(perm)}
                />
                {perm}
              </label>
            ))}
          </div>
        )}

        <Button
          type="button"
          disabled={creating}
          onClick={() =>
            create({
              ...form,
              permissions:
                form.role === "superadmin" ? undefined : form.permissions,
            })
          }
        >
          {creating ? "Creating..." : "Create admin"}
        </Button>
      </div>
    </div>
  );
}

export default Admins;

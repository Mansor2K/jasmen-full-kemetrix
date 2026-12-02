import axios from "./axios";

function authHeaders() {
  return { access_token: localStorage.getItem("WATER_USER_TOKEN") };
}

export async function getPermissionCatalog() {
  const response = await axios.get("admin/v1/permissions", {
    headers: authHeaders(),
  });
  return response.data;
}

export async function getAdmins() {
  const response = await axios.get("admin/v1/GetAdmins", {
    headers: authHeaders(),
  });
  return response.data;
}

export async function createAdmin(payload) {
  const response = await axios.post("admin/v1/CreateAdmin", payload, {
    headers: authHeaders(),
  });
  return response.data;
}

export async function updateAdmin(id, payload) {
  const response = await axios.patch(`admin/v1/UpdateAdmin/${id}`, payload, {
    headers: authHeaders(),
  });
  return response.data;
}

export async function assignAdminRole(payload) {
  const response = await axios.post("admin/v1/AssignAdminRole", payload, {
    headers: authHeaders(),
  });
  return response.data;
}

export async function getEngineToken(userId) {
  const response = await axios.get(`admin/v1/GetEngineToken/${userId}`, {
    headers: authHeaders(),
  });
  return response.data;
}

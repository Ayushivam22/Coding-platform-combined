import { apiRequest } from "./client";

export function fetchAdminOverview() {
  return apiRequest("/api/admin/overview", {}, "Failed to load admin overview");
}

export function fetchAdminUsers() {
  return apiRequest("/api/admin/users", {}, "Failed to load users");
}

export function fetchAdminUserDetail(id) {
  return apiRequest(
    `/api/admin/users/${encodeURIComponent(id)}`,
    {},
    "Failed to load user details"
  );
}

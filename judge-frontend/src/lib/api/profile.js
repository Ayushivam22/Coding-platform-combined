import { apiRequest } from "./client";

export function fetchUserProfile() {
  return apiRequest("/api/profile", {}, "Failed to load profile");
}

export function updateUserProfile(payload) {
  return apiRequest(
    "/api/profile",
    { method: "PUT", body: JSON.stringify(payload) },
    "Failed to update profile"
  );
}

import { apiRequest } from "./client";

export function fetchSubmissions() {
  return apiRequest("/api/submissions", {}, "Failed to load submissions");
}

export function saveSubmission(sub) {
  return apiRequest(
    "/api/submissions",
    { method: "POST", body: JSON.stringify(sub) },
    "Failed to save submission"
  );
}

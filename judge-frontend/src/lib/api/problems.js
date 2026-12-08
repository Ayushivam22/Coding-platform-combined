import { apiRequest } from "./client";

export function fetchProblems() {
  return apiRequest("/api/problems", {}, "Failed to load problems");
}

export function createProblem(problem) {
  return apiRequest(
    "/api/problems",
    { method: "POST", body: JSON.stringify(problem) },
    "Failed to create problem"
  );
}

export function updateProblem(id, problem) {
  return apiRequest(
    `/api/problems/${encodeURIComponent(id)}`,
    { method: "PUT", body: JSON.stringify(problem) },
    "Failed to update problem"
  );
}

export function deleteProblem(id) {
  return apiRequest(
    `/api/problems/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "Failed to delete problem"
  );
}

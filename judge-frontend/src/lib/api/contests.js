import { apiRequest } from "./client";

export function fetchContests() {
  return apiRequest("/api/contests", {}, "Failed to load contests");
}

export function fetchContestDetail(id) {
  return apiRequest(`/api/contests/${encodeURIComponent(id)}`, {}, "Failed to load contest");
}

export function createContest(payload) {
  return apiRequest(
    "/api/contests",
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to create contest"
  );
}

export function updateContest(id, payload) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}`,
    { method: "PUT", body: JSON.stringify(payload) },
    "Failed to update contest"
  );
}

export function deleteContest(id) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "Failed to delete contest"
  );
}

export function registerContest(id) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}/register`,
    { method: "POST" },
    "Failed to register"
  );
}

export function submitContestSolution(id, payload) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}/submit`,
    { method: "POST", body: JSON.stringify(payload) },
    "Failed to submit contest solution"
  );
}

export function fetchContestLeaderboard(id) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}/leaderboard`,
    {},
    "Failed to load leaderboard"
  );
}

export function fetchContestSubmissions(id) {
  return apiRequest(
    `/api/contests/${encodeURIComponent(id)}/submissions`,
    {},
    "Failed to load contest submissions"
  );
}

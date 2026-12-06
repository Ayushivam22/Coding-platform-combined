/**
 * Judge Server REST API Client
 * POST /execute  — compile & run code
 * GET  /health   — server health check
 */

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

let memoryToken = "";

function getToken() {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = localStorage.getItem("pxj_token") || "";
    if (memoryToken) return memoryToken;
  } catch {
    // Ignore storage access errors
  }
  try {
    memoryToken = sessionStorage.getItem("pxj_token") || "";
  } catch {
    // Ignore storage access errors
  }
  return memoryToken;
}

export function setToken(token) {
  memoryToken = token || "";
  try {
    if (token) localStorage.setItem("pxj_token", token);
    else localStorage.removeItem("pxj_token");
  } catch {
    // Ignore storage access errors
  }
  try {
    if (token) sessionStorage.setItem("pxj_token", token);
    else sessionStorage.removeItem("pxj_token");
  } catch {
    // Ignore storage access errors
  }
}

function authHeaders() {
  const token = getToken();
  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { "Content-Type": "application/json" };
}

async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Server returned HTTP ${res.status} (non-JSON response). Make sure judge-backend is running and restarted.`
    );
  }
}

export async function loginUser(username, password) {
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Login failed");
  setToken(data.token);
  return data.user;
}

export async function logoutUser() {
  const headers = authHeaders();
  setToken("");
  try {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: "POST",
      headers,
      credentials: "include",
    });
  } catch {
    // Ignore network errors on logout
  }
}

export async function fetchCurrentUser() {
  try {
    const res = await fetch(`${API_URL}/api/auth/me`, {
      headers: authHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      setToken("");
      return null;
    }
    const data = await res.json();
    return data.user;
  } catch {
    return null;
  }
}

export async function fetchProblems() {
  const res = await fetch(`${API_URL}/api/problems`, { headers: authHeaders(), credentials: "include" });
  if (!res.ok) throw new Error("Failed to load problems");
  return res.json();
}

export async function createProblem(problem) {
  const res = await fetch(`${API_URL}/api/problems`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(problem),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to create problem");
  return data;
}

export async function updateProblem(id, problem) {
  const res = await fetch(`${API_URL}/api/problems/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(problem),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to update problem");
  return data;
}

export async function deleteProblem(id) {
  const res = await fetch(`${API_URL}/api/problems/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to delete problem");
  return data;
}

export async function fetchSubmissions() {
  const res = await fetch(`${API_URL}/api/submissions`, {
    headers: authHeaders(),
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load submissions");
  return res.json();
}

export async function saveSubmission(sub) {
  const res = await fetch(`${API_URL}/api/submissions`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(sub),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to save submission");
  return data;
}

export async function fetchUserProfile() {
  const res = await fetch(`${API_URL}/api/profile`, {
    headers: authHeaders(),
    credentials: "include",
  });
  if (!res.ok) throw new Error("Failed to load profile");
  return res.json();
}

export async function updateUserProfile(payload) {
  const res = await fetch(`${API_URL}/api/profile`, {
    method: "PUT",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to update profile");
  return data;
}

// ── Contests API ──
export async function fetchContests() {
  const res = await fetch(`${API_URL}/api/contests`, {
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to load contests");
  return data;
}

export async function fetchContestDetail(id) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}`, {
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to load contest");
  return data;
}

export async function createContest(payload) {
  const res = await fetch(`${API_URL}/api/contests`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to create contest");
  return data;
}

export async function updateContest(id, payload) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to update contest");
  return data;
}

export async function deleteContest(id) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to delete contest");
  return data;
}

export async function registerContest(id) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}/register`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to register");
  return data;
}

export async function submitContestSolution(id, payload) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}/submit`, {
    method: "POST",
    headers: authHeaders(),
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to submit contest solution");
  return data;
}

export async function fetchContestLeaderboard(id) {
  const res = await fetch(`${API_URL}/api/contests/${encodeURIComponent(id)}/leaderboard`, {
    headers: authHeaders(),
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || "Failed to load leaderboard");
  return data;
}

export async function checkHealth() {
  const start = performance.now();
  try {
    const res = await fetch(`${API_URL}/api/health`, { signal: AbortSignal.timeout(4000) });
    return { online: res.ok, latency: res.ok ? Math.round(performance.now() - start) : null };
  } catch { return { online: false, latency: null }; }
}

export async function executeCode(payload) {
  const res = await fetch(`${API_URL}/api/execute`, {
    method: 'POST', headers: authHeaders(), credentials: 'include',
    body: JSON.stringify({ language: payload.language, code: payload.code, stdin: payload.stdin || '' }),
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || 'Execution failed');
  return data;
}

export async function fetchSubmission(id) {
  const res = await fetch(`${API_URL}/api/submissions/${encodeURIComponent(id)}`, { headers: authHeaders(), credentials: 'include' });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || 'Unable to load submission');
  return data;
}

export async function fetchSolved() {
  const res = await fetch(`${API_URL}/api/solved`, { headers: authHeaders(), credentials: 'include' });
  if (!res.ok) throw new Error('Unable to load solved status');
  return res.json();
}

export async function draftRequest(problemId, language, code) {
  const res = await fetch(`${API_URL}/api/drafts/${encodeURIComponent(problemId)}/${language}`, {
    method: code === undefined ? 'GET' : 'PUT', headers: authHeaders(), credentials: 'include',
    body: code === undefined ? undefined : JSON.stringify({ code }),
  });
  if (!res.ok) throw new Error('Draft sync failed');
  return res.json();
}

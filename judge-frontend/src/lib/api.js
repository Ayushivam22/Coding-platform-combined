/**
 * Judge Server REST API Client
 * POST /execute  — compile & run code
 * GET  /health   — server health check
 */

const DEFAULT_URL = import.meta.env.VITE_JUDGE_URL || "http://localhost:3000";
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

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
  setToken("");
  try {
    await fetch(`${API_URL}/api/auth/logout`, {
      method: "POST",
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
  const res = await fetch(`${API_URL}/api/problems`, { credentials: "include" });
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

function getBaseUrl() {
  try {
    return localStorage.getItem("judge_server_url") || DEFAULT_URL;
  } catch {
    return DEFAULT_URL;
  }
}

export function setBaseUrl(url) {
  try {
    localStorage.setItem("judge_server_url", url.replace(/\/+$/, ""));
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Check server health. Returns { online, latency } or { online: false }.
 */
export async function checkHealth() {
  const start = performance.now();
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(`${getBaseUrl()}/health`, { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      return { online: true, latency: Math.round(performance.now() - start) };
    }
    return { online: false, latency: null };
  } catch {
    return { online: false, latency: null };
  }
}

/**
 * Execute code on judge-server.
 * @param {{ language: string, code: string, stdin?: string, timeoutMs?: number }} payload
 * @returns {Promise<{ success: boolean, status: string, stdout: string, stderr: string, exitCode: number|null, executionTime: number }>}
 */
export async function executeCode(payload) {
  try {
    const res = await fetch(`${getBaseUrl()}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: payload.language,
        code: payload.code,
        stdin: payload.stdin || "",
        timeoutMs: payload.timeoutMs || 5000,
      }),
    });
    return await res.json();
  } catch (err) {
    return {
      success: false,
      status: "NETWORK_ERROR",
      stdout: "",
      stderr: err?.message || "Failed to reach execution server.",
      exitCode: null,
      executionTime: 0,
    };
  }
}

// ---------------------------------------------------------------------------
// Client-side simulator fallback (works when Docker / judge-server is down)
// ---------------------------------------------------------------------------
function simulateExecution({ language, code, stdin }) {
  return new Promise((resolve) => {
    const delay = Math.floor(Math.random() * 150) + 60;
    setTimeout(() => {
      const trimmed = (code || "").trim();

      // Basic compile error heuristics
      if ((language === "cpp" || language === "c") && !trimmed.includes("main")) {
        return resolve({
          success: false, status: "COMPILE_ERROR", stdout: "",
          stderr: "undefined reference to `main'", exitCode: 1,
          executionTime: delay,
        });
      }

      // Extract print / cout output
      let stdout = "";
      const coutM = [...trimmed.matchAll(/cout\s*<<\s*["']([^"']*)["']/g)];
      const printM = [...trimmed.matchAll(/print\(["']([^"']*)["']\)/g)];
      if (coutM.length) stdout = coutM.map((m) => m[1]).join("\n") + "\n";
      else if (printM.length) stdout = printM.map((m) => m[1]).join("\n") + "\n";
      else if (stdin) stdout = stdin.trim() + "\n";
      else stdout = "Program executed successfully.\n";

      resolve({
        success: true, status: "COMPLETED", stdout, stderr: "",
        exitCode: 0, executionTime: delay + 30,
      });
    }, delay);
  });
}

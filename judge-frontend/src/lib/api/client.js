export const DEFAULT_URL = (import.meta.env.VITE_JUDGE_URL || "http://localhost:3000").replace(/\/+$/, "");
export const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/+$/, "");

let memoryToken = "";

export function getToken() {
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

export function authHeaders() {
  const token = getToken();
  return token
    ? { "Content-Type": "application/json", Authorization: `Bearer ${token}` }
    : { "Content-Type": "application/json" };
}

export async function parseJsonSafe(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(
      `Server returned HTTP ${res.status} (non-JSON response). Make sure judge-backend is running and restarted.`
    );
  }
}

export async function apiRequest(path, options = {}, fallbackError = "Request failed") {
  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...authHeaders(),
      ...(options.headers || {}),
    },
    credentials: "include",
  });
  const data = await parseJsonSafe(res);
  if (!res.ok) throw new Error(data.error || fallbackError);
  return data;
}

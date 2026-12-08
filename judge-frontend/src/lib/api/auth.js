import { API_URL, apiRequest, authHeaders, setToken } from "./client";

export async function loginUser(username, password, role) {
  const data = await apiRequest(
    "/api/auth/login",
    { method: "POST", body: JSON.stringify({ username, password, role }) },
    "Login failed"
  );
  setToken(data.token);
  return data.user;
}

export async function signupUser({ username, password, displayName }) {
  const data = await apiRequest(
    "/api/auth/signup",
    { method: "POST", body: JSON.stringify({ username, password, displayName }) },
    "Sign up failed"
  );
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

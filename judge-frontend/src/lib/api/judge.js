import { DEFAULT_URL } from "./client";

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

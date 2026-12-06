/**
 * Judge Server REST API Client
 * POST /execute  — compile & run code
 * GET  /health   — server health check
 */

const DEFAULT_URL = "https://compile.aksbuilds.site";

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

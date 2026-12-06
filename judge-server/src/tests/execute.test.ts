import app from "../app.js";
import type { Server } from "node:http";

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function test(name: string, fn: () => Promise<void>) {
  process.stdout.write(`Testing: ${name}... `);
  try {
    await fn();
    console.log("PASS");
    results.push({ name, passed: true });
  } catch (err: any) {
    console.log("FAIL");
    console.error(`  Error in "${name}":`, err.message || err);
    results.push({ name, passed: false, error: err.message || String(err) });
  }
}

async function runAllTests() {
  console.log("\n=======================================================");
  console.log("    STANDALONE JUDGE SERVER INTEGRATION TEST SUITE     ");
  console.log("=======================================================\n");

  const PORT = 3099;
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(PORT, "127.0.0.1", () => resolve(s));
  });

  const baseUrl = `http://127.0.0.1:${PORT}`;

  try {
    // 1. Health Endpoint
    await test("GET /health returns 200 and status ok", async () => {
      const res = await fetch(`${baseUrl}/health`);
      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (data.status !== "ok") {
        throw new Error(`Expected status: "ok", got: ${JSON.stringify(data)}`);
      }
    });

    // 2. Successful C++ Execution with Stdin
    await test("POST /execute - Successful C++ execution with stdin", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: `#include <iostream>
using namespace std;
int main() {
    int a, b;
    if (cin >> a >> b) {
        cout << a + b << endl;
    }
    return 0;
}`,
          stdin: "10 20",
        }),
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (!data.success || data.status !== "COMPLETED") {
        throw new Error(`Expected status COMPLETED, got: ${JSON.stringify(data)}`);
      }
      if (data.exitCode !== 0) {
        throw new Error(`Expected exitCode 0, got: ${data.exitCode}`);
      }
      if (data.stdout.trim() !== "30") {
        throw new Error(`Expected stdout '30', got: '${data.stdout}'`);
      }
    });

    // 3. C++ Compilation Error
    await test("POST /execute - C++ compilation error handling", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: `#include <iostream>
int main() {
    this_is_a_syntax_error;
    return 0;
}`,
          stdin: "",
        }),
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (data.success !== false || data.status !== "COMPILE_ERROR") {
        throw new Error(`Expected status COMPILE_ERROR, got: ${JSON.stringify(data)}`);
      }
      if (!data.stderr || data.stderr.length === 0) {
        throw new Error("Expected non-empty stderr on compilation error");
      }
      if (data.exitCode === 0 || data.exitCode === null) {
        throw new Error(`Expected non-zero exitCode for compile error, got: ${data.exitCode}`);
      }
    });

    // 4. Runtime Error
    await test("POST /execute - C++ runtime error / non-zero exit code", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: `#include <iostream>
#include <cstdlib>
using namespace std;
int main() {
    cerr << "Fatal runtime failure" << endl;
    return 42;
}`,
          stdin: "",
        }),
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (data.success !== false || data.status !== "RUNTIME_ERROR") {
        throw new Error(`Expected status RUNTIME_ERROR, got: ${JSON.stringify(data)}`);
      }
      if (data.exitCode !== 42) {
        throw new Error(`Expected exitCode 42, got: ${data.exitCode}`);
      }
      if (!data.stderr.includes("Fatal runtime failure")) {
        throw new Error(`Expected stderr to contain runtime error message, got: '${data.stderr}'`);
      }
    });

    // 5. Time Limit Exceeded (Timeout)
    await test("POST /execute - Timeout / TIME_LIMIT_EXCEEDED termination", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: `int main() {
    while (true) {}
    return 0;
}`,
          stdin: "",
          timeoutMs: 1500,
        }),
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (data.success !== false || data.status !== "TIME_LIMIT_EXCEEDED") {
        throw new Error(`Expected status TIME_LIMIT_EXCEEDED, got: ${JSON.stringify(data)}`);
      }
      if (data.exitCode !== null) {
        throw new Error(`Expected exitCode null on timeout, got: ${data.exitCode}`);
      }
      if (data.executionTime < 1400) {
        throw new Error(`Expected executionTime >= 1400ms, got: ${data.executionTime}`);
      }
    });

    // 6. Python Execution
    await test("POST /execute - Python execution with stdin", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "python",
          code: `a, b = map(int, input().split())
print(a * b)`,
          stdin: "6 7",
        }),
      });

      if (res.status !== 200) {
        throw new Error(`Expected HTTP 200, got ${res.status}`);
      }
      const data = (await res.json()) as any;
      if (!data.success || data.status !== "COMPLETED") {
        throw new Error(`Expected status COMPLETED, got: ${JSON.stringify(data)}`);
      }
      if (data.exitCode !== 0) {
        throw new Error(`Expected exitCode 0, got: ${data.exitCode}`);
      }
      if (data.stdout.trim() !== "42") {
        throw new Error(`Expected stdout '42', got: '${data.stdout}'`);
      }
    });

    // 7. Input Validation - Missing/Unsupported Language
    await test("POST /execute - Missing or invalid language returns HTTP 400", async () => {
      const res1 = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: "print('hello')",
        }),
      });
      if (res1.status !== 400) {
        throw new Error(`Expected HTTP 400 for missing language, got ${res1.status}`);
      }

      const res2 = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "brainfuck",
          code: "++++++++[>++++[>++>+++>+++>+<<<<-]>+>+>->>+[<]<-]>>.",
        }),
      });
      if (res2.status !== 400) {
        throw new Error(`Expected HTTP 400 for unsupported language, got ${res2.status}`);
      }
    });

    // 8. Input Validation - Empty Code
    await test("POST /execute - Empty code returns HTTP 400", async () => {
      const res = await fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: "   \n\t  ",
        }),
      });
      if (res.status !== 400) {
        throw new Error(`Expected HTTP 400 for empty code, got ${res.status}`);
      }
    });

    // 9. Concurrent Executions Isolation
    await test("POST /execute - Concurrent executions with isolated workspaces", async () => {
      const req1 = fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "cpp",
          code: `#include <iostream>\nint main(){ int a, b; std::cin >> a >> b; std::cout << (a + b); return 0; }`,
          stdin: "100 200",
        }),
      }).then((r) => r.json() as Promise<any>);

      const req2 = fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "python",
          code: `import sys\na, b = map(int, sys.stdin.read().split())\nprint(f"PYTHON_{a*b}")`,
          stdin: "10 5",
        }),
      }).then((r) => r.json() as Promise<any>);

      const req3 = fetch(`${baseUrl}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "c",
          code: `#include <stdio.h>\nint main(){ printf("HELLO_FROM_C"); return 0; }`,
          stdin: "",
        }),
      }).then((r) => r.json() as Promise<any>);

      const [res1, res2, res3] = await Promise.all([req1, req2, req3]);

      if (res1.stdout.trim() !== "300") {
        throw new Error(`Req1 output mismatch: got '${res1.stdout}', expected '300'`);
      }
      if (res2.stdout.trim() !== "PYTHON_50") {
        throw new Error(`Req2 output mismatch: got '${res2.stdout}', expected 'PYTHON_50'`);
      }
      if (res3.stdout.trim() !== "HELLO_FROM_C") {
        throw new Error(`Req3 output mismatch: got '${res3.stdout}', expected 'HELLO_FROM_C'`);
      }
    });

  } finally {
    server.close();
  }

  console.log("\n=======================================================");
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed).length;
  console.log(`Test Results: ${passed} Passed, ${failed} Failed`);
  console.log("=======================================================\n");

  if (failed > 0) {
    process.exit(1);
  }
}

runAllTests().catch((err) => {
  console.error("Test runner error:", err);
  process.exit(1);
});

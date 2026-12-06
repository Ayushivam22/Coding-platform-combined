# PROJECT_CONTEXT.md — `judge-server`

> **Source of Truth**: This document is a technical reverse-engineering of the `judge-server` repository. Every file path, symbol name, behaviour, and limitation below is derived directly from the codebase.

---

## 1. Project Overview

### What the Project Is
`judge-server` is a Node.js + TypeScript + Express backend service that compiles and executes untrusted user-submitted source code inside isolated Docker containers.

### What Problem It Solves & Primary Purpose
Executing arbitrary user code directly on a host machine exposes the host to infinite loops, memory exhaustion, filesystem tampering, privilege escalation, and network abuse. `judge-server` solves this by:
1. Writing each submission's code and `stdin` into an isolated temporary workspace directory on the host.
2. Mounting that workspace into an unprivileged, network-disabled, resource-capped Docker container (`judge-image`).
3. Compiling (if required) and executing the program inside the container with a strict timeout.
4. Returning structured execution results (`COMPLETED`, `COMPILE_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`, `INTERNAL_ERROR`) and cleaning up both container and workspace.

### Intended Users
- Frontend coding playgrounds / online IDEs / competitive programming platforms that need a sandboxed remote code execution (RCE) API (`POST /execute`).
- Internal backend services (the codebase also contains a partially wired problem-judging subsystem for LeetCode/Codeforces-style multi-testcase judging).

### Currently Supported vs. Incomplete / Planned Features
- **Implemented & Wired to HTTP API**:
  - `GET /health` health-check endpoint.
  - `POST /execute` standalone code execution endpoint supporting `cpp` (`c++`), `c`, and `python` (`py`, `python3`) with custom `stdin` and `timeoutMs`.
  - Docker container isolation (`--network none`, `--user judge`, `--cpus 1`, `--memory 512m`, `--pids-limit 128`, `--cap-drop ALL`, `--security-opt no-new-privileges`).
  - Temporary workspace creation, preparation, and cleanup.
- **Implemented as Standalone Modules (Not Wired to HTTP API)**:
  - `src/judge/judge.ts` (`judgeSubmission`): Full problem-judging pipeline (load problem → populate workspace with `code.cpp`, `main.cpp` driver, `testcases.txt` → compile → execute → normalize & compare against expected output).
  - `src/evaluation/evaluation.ts` (`evaluate`): Whitespace-normalizing output comparator (`ACCEPTED` / `WRONG_ANSWER`).
  - `src/problem-loader/` (`loadProblem`, `cacheExists`, `localStorage`): Local problem asset caching and loading.
- **Incomplete / Stubbed / Unused Dependencies**:
  - `src/problem-loader/storage.ts` is an empty file (0 bytes).
  - `@aws-sdk/client-s3` and `ioredis` are listed in `package.json` dependencies, but are not imported anywhere in `src/` yet.
  - No authentication, rate limiting, or persistent database exists.

---

## 2. Technology Stack

| Technology | Where Used | Purpose & Role |
| :--- | :--- | :--- |
| **Node.js (ESM)** | Runtime (`"type": "module"`) | Executes the compiled `dist/` JavaScript server; spawns `docker` CLI subprocesses via `node:child_process`. |
| **TypeScript (`^6.0.3`)** | `src/**/*.ts`, `tsconfig.json` | Static typing with `"strict": true`, `"module": "nodenext"`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`. |
| **Express (`^4.21.2`)** | `src/app.ts`, `src/routes/`, `src/controllers/` | HTTP server, JSON body parsing (`5mb` limit), routing, and error/404 handling. |
| **CORS (`^2.8.5`)** | `src/app.ts` | Cross-Origin Resource Sharing middleware configured via `CORS_ORIGIN` env var (default `*`). |
| **dotenv (`^17.4.2`)** | `src/index.ts` | Loads `.env` into `process.env` at startup (`import "dotenv/config"`). |
| **Docker CLI** | `src/container/docker.ts` | Invoked via `runProcess("docker", ...)` to create, start, exec into, stop, and force-remove isolated containers. |
| **Debian Bookworm Slim** | `Dockerfile` | Base image for `judge-image` containing `gcc`, `g++`, `python3`, `make`, `libc6-dev`, and an unprivileged `judge` user. |
| **`ioredis` (`^5.11.1`)** | `package.json` only | Installed dependency; **not currently imported** in `src/`. |
| **`@aws-sdk/client-s3` (`^3.1121.0`)** | `package.json` only | Installed dependency; **not currently imported** in `src/`. |

---

## 3. Project Structure & File-Level Responsibilities

```text
judge-server/
├── Dockerfile                  # Builds `judge-image` (debian:bookworm-slim + gcc/g++/python3 + user `judge`)
├── package.json                # Scripts (build, dev, watch, start, test) and dependencies
├── tsconfig.json               # TypeScript compiler config (rootDir: ./src, outDir: ./dist)
├── .env.example                # Sample env vars: PORT, HOST, CORS_ORIGIN, DEFAULT_TIMEOUT_MS, DOCKER_IMAGE
├── workspaces/                 # Runtime directory where temporary per-submission folders are created
└── src/
    ├── index.ts                # Entrypoint: loads dotenv, starts HTTP server, registers SIGINT/SIGTERM
    ├── app.ts                  # Express app setup (CORS, JSON parser, routes, 404 handler)
    ├── types.ts                # Shared top-level types (Submission, Verdict, etc.)
    ├── routes/
    │   ├── index.ts            # Mounts /execute and /health
    │   ├── execute.routes.ts   # POST /execute -> executeController
    │   └── health.routes.ts    # GET /health -> healthController
    ├── controllers/
    │   ├── execute.controller.ts # Validates POST /execute body, calls executionService
    │   └── health.controller.ts  # Returns { status: "ok" }
    ├── services/
    │   └── execution.service.ts  # ExecutionService.execute(): orchestrates workspace, container, compile, run, cleanup
    ├── languages/
    │   ├── config.ts           # SUPPORTED_LANGUAGES (cpp, c, python) + ALIASES + getLanguageConfig()
    │   ├── types.ts            # LanguageConfig interface
    │   └── index.ts            # Barrel exports
    ├── workspace/
    │   ├── workspace.ts        # createWorkspace, prepareWorkspace, populateWorkspace, removeWorkspace
    │   ├── types.ts            # Workspace interface
    │   └── index.ts            # Barrel exports
    ├── container/
    │   ├── constants.ts        # DEFAULT_IMAGE, DEFAULT_WORKDIR, resource & security defaults
    │   ├── container.ts        # createContainer() wrapper returning Container interface
    │   ├── docker.ts           # Low-level docker CLI wrappers (create, start, exec, stop, remove)
    │   ├── process.ts          # Container process helpers
    │   ├── types.ts            # Container, CreateContainerOptions, ExecOptions, ExecResult
    │   └── index.ts            # Barrel exports
    ├── compiler/
    │   ├── compiler.ts         # compile(containerId, command, options) -> CompileResult
    │   ├── cpp.ts              # C++ specific compiler helpers
    │   ├── types.ts            # CompileResult
    │   └── index.ts            # Barrel exports
    ├── executor/
    │   ├── executor.ts         # execute(containerId, inputFile, runCommand, options) -> ExecutionResult
    │   ├── types.ts            # ExecutionStatus enum, ExecutionResult
    │   └── index.ts            # Barrel exports
    ├── judge/                  # (Not wired to HTTP) Multi-testcase judging orchestrator
    │   ├── judge.ts            # judgeSubmission(submission)
    │   └── types.ts            # JudgeResult
    ├── evaluation/             # (Not wired to HTTP) Output comparison
    │   ├── evaluation.ts       # evaluate(actualOutput, expectedOutput)
    │   └── types.ts            # EvaluationStatus, EvaluationResult
    ├── problem-loader/         # (Not wired to HTTP) Problem asset caching/loading
    │   ├── loader.ts           # loadProblem(problemId)
    │   ├── cache.ts            # cacheExists, createCache, removeCache
    │   ├── local-storage.ts    # Local filesystem problem asset downloader
    │   ├── storage.ts          # Empty file (placeholder for S3/remote storage)
    │   └── types.ts            # Path helpers (getDriverPath, getTestcasePath, etc.)
    ├── utils/
    │   └── process.ts          # runProcess(command, args, options) using node:child_process.spawn
    └── tests/
        ├── execute.test.ts     # Integration test suite for GET /health and POST /execute
        ├── container.test.ts   # Container unit/integration tests
        ├── problem-loader.test.ts # Problem loader tests
        └── workspace.test.ts   # Workspace tests
```

---

## 4. System Architecture

```text
Client
  │
  │  POST /execute { language, code, stdin?, timeoutMs? }
  ▼
Express App (src/app.ts)
  │
  ▼
executeController (src/controllers/execute.controller.ts)
  │  Validates language, code, stdin, timeoutMs
  ▼
ExecutionService.execute (src/services/execution.service.ts)
  ├──► 1. Workspace (src/workspace/workspace.ts)
  │       createWorkspace(submissionId) -> workspaces/<submissionId>/
  │       prepareWorkspace(...) -> writes <sourceFile> + input.txt
  │
  ├──► 2. Container (src/container/container.ts -> docker.ts)
  │       `docker create` (bind-mounts workspace to /workspace, --network none, --user judge, ...)
  │       `docker start`
  │
  ├──► 3. Compiler (src/compiler/compiler.ts) [if langConfig.compileCmd exists]
  │       `docker exec <id> g++ main.cpp -std=c++20 -O2 -o main`
  │
  ├──► 4. Executor (src/executor/executor.ts)
  │       `docker exec <id> sh -c "<runCmd> < input.txt"` (with timeoutMs)
  │
  └──► 5. Cleanup (finally block)
          `docker rm -f <id>`
          `fs.rm(workspaces/<submissionId>, { recursive: true, force: true })`
```

---

## 5. Low-Level Technical Implementation

### `POST /execute` Request Lifecycle
1. **Entrypoint (`src/index.ts`)**: `app.listen(PORT, HOST)` starts Express.
2. **Routing (`src/routes/index.ts` → `src/routes/execute.routes.ts`)**: Routes `POST /execute` to `executeController`.
3. **Validation (`src/controllers/execute.controller.ts`)**:
   - `getLanguageConfig(language)` normalizes `language.trim().toLowerCase()`, resolves aliases (`"c++"` → `"cpp"`, `"py"` / `"python3"` → `"python"`), and looks up `SUPPORTED_LANGUAGES`. Returns `400` if missing/unsupported.
   - Checks `code` is a non-empty string (`code.trim().length > 0`). Returns `400` otherwise.
   - Checks `stdin` (if `!== undefined`) is a string, and `timeoutMs` (if `!== undefined`) is a positive number.
4. **Orchestration (`ExecutionService.execute` in `src/services/execution.service.ts`)**:
   - Generates `submissionId = \`exec-${Date.now()}-${Math.random().toString(36).substring(2, 9)}\``.
   - Computes `timeoutMs`: `request.timeoutMs > 0 ? request.timeoutMs : (process.env.DEFAULT_TIMEOUT_MS ? parseInt(..., 10) : 5000)`.
   - **Workspace**: `createWorkspace(submissionId)` creates `workspaces/<submissionId>`. `prepareWorkspace(...)` writes `request.code` to `langConfig.sourceFile` (`main.cpp`, `main.c`, or `main.py`) and `request.stdin ?? ""` to `input.txt`.
   - **Container**: `createContainer({ workspace, image })` calls `docker.createContainer` (`docker create` with `--network none`, `--user judge`, `--cpus 1`, `--memory 512m`, `--pids-limit 128`, `--cap-drop ALL`, `--security-opt no-new-privileges`, `-v <workspace.path>:/workspace`, `-w /workspace`) and then `docker.startContainer(containerId)`. If `startContainer` fails, it best-effort removes the container and rethrows.
   - **Compile**: If `langConfig.compileCmd` is defined, calls `compile(container.id, compileCmd)` which runs `execInContainer(containerId, command, { timeoutMs: 15000 })`. If `compileResult.exitCode !== 0`, returns `{ success: false, status: "COMPILE_ERROR", stdout, stderr, exitCode, executionTime }`.
   - **Execute**: Calls `execute(container.id, "input.txt", runCmd, { timeoutMs })`. Internally, `execInContainer` builds `["exec", containerId, "sh", "-c", "<...command> < input.txt"]` and runs it via `runProcess("docker", args, { timeoutMs })`.
     - If `runProcess` hits `timeoutMs`, it sends `SIGKILL` to the `docker exec` child process, sets `timedOut = true`, and `execInContainer` immediately calls `stopContainer(containerId)` to kill the runaway process inside the container.
     - `execute()` maps `timedOut` → `ExecutionStatus.TIME_LIMIT_EXCEEDED`, `exitCode === 0` → `ExecutionStatus.SUCCESS`, else `ExecutionStatus.RUNTIME_ERROR`.
   - **Cleanup (`finally`)**: Calls `container.remove()` (`docker rm -f <id>`) and `removeWorkspace(workspace)` (`fs.rm(..., { recursive: true, force: true })`), catching and logging any cleanup errors.

### `runProcess` (`src/utils/process.ts`)
- Wraps `node:child_process.spawn(command, args, { ...options, stdio: ["ignore", "pipe", "pipe"] })`.
- Tracks elapsed time with `performance.now()`.
- Accumulates `stdout` and `stderr` chunks as strings.
- If `timeoutMs > 0`, sets a `setTimeout` that marks `timedOut = true` and calls `child.kill("SIGKILL")`.

---

## 6. API & Communication Layer

### `GET /health`
- **Controller**: `healthController` (`src/controllers/health.controller.ts`)
- **Response (`200 OK`)**: `{ "status": "ok" }`

### `POST /execute`
- **Controller**: `executeController` (`src/controllers/execute.controller.ts`)
- **Request Body (`ExecuteRequest`)**:
  ```json
  {
    "language": "cpp" | "c" | "python" | "c++" | "py" | "python3",
    "code": "string (required, non-empty)",
    "stdin": "string (optional, default '')",
    "timeoutMs": "number (optional, > 0)"
  }
  ```
- **Responses**:
  - `200 OK`: `ExecuteResponse` with `status` in `"COMPLETED" | "COMPILE_ERROR" | "RUNTIME_ERROR" | "TIME_LIMIT_EXCEEDED"`, `success: boolean`, `stdout: string`, `stderr: string`, `exitCode: number | null`, `executionTime: number`.
  - `400 Bad Request`: `{ "error": "..." }` for invalid `language`, `code`, `stdin`, or `timeoutMs`.
  - `500 Internal Server Error`: `ExecuteResponse` with `status: "INTERNAL_ERROR"` and `error: string`.

### Internal Communication
- No WebSockets, message queues, Redis pub/sub, or background workers are currently wired. All execution is synchronous per HTTP request.

---

## 7. Database & Data Modeling
- **No database is used.** All state is ephemeral per request (temporary files in `workspaces/<submissionId>/` and ephemeral Docker containers).
- `problem-loader/` uses local filesystem directories as a cache for problem assets (`driverPath`, `testcasePath`, `expectedOutputPath`).

---

## 8. Authentication, Authorization & Security

### Implemented Security Measures
- **Container Sandboxing (`src/container/constants.ts`, `src/container/docker.ts`)**:
  - `--network none`: Disables all network access inside the container.
  - `--user judge`: Runs as non-root user `judge` (created in `Dockerfile` with `/usr/sbin/nologin`).
  - `--cap-drop ALL` & `--security-opt no-new-privileges`: Drops all Linux capabilities and prevents privilege escalation.
  - `--cpus 1`, `--memory 512m`, `--pids-limit 128`: Caps CPU, memory, and fork-bomb/process count.
- **CORS**: Configured via `CORS_ORIGIN` (defaults to `*`).
- **Payload Limit**: `express.json({ limit: "5mb" })`.

### Missing Protections / Security Risks
- **No Authentication / Authorization**: Anyone who can reach the server can execute code.
- **No Rate Limiting / Concurrency Cap**: Unlimited concurrent `POST /execute` requests can exhaust host CPU, memory, or Docker daemon resources.
- **Docker Socket Access**: The Node process invokes `docker` CLI, which requires access to the Docker daemon (equivalent to root on the host if compromised).

---

## 9. State Management & Data Flow
- **Backend State**: Stateless across requests. Each request creates an isolated `Workspace` (`workspaces/<submissionId>`) and `Container`, which are destroyed in `finally`.
- **Cache State (`src/problem-loader/cache.ts`)**: Checks local filesystem existence for `driverPath`, `testcasePath`, and `expectedOutputPath` before downloading.

---

## 10. Core Algorithms & Business Logic
- **Output Normalization & Comparison (`src/evaluation/evaluation.ts`)**:
  - `normalizeOutput(output)` converts `\r\n` and `\r` to `\n`, trims leading/trailing whitespace, splits on `/\s+/`, and joins with `" "`.
  - `evaluate(actualOutput, expectedOutput)` compares normalized strings in $O(N)$ time and $O(N)$ space, and if mismatched, `findFirstDifference()` reports the first differing token index.

---

## 11. Error Handling & Failure Scenarios
- **Validation Errors**: Caught in `executeController` and returned as `400`.
- **Compilation Errors**: Caught in `ExecutionService.execute` (`!compileResult.success`) and returned as `200` with `status: "COMPILE_ERROR"`.
- **Timeouts**: `runProcess` kills `docker exec` with `SIGKILL`; `execInContainer` calls `stopContainer(containerId)` to terminate the container process.
- **Docker / Filesystem Errors**: Caught by `try/catch` in `ExecutionService.execute`, returning `500` with `status: "INTERNAL_ERROR"`.
- **Cleanup**: Always runs in `finally` with `.catch(() => {})` / `try-catch` so failed cleanup does not mask the primary response.

---

## 12. Deployment & Infrastructure
- **Build & Run**:
  - `npm run build` (`tsc`) compiles `src/` to `dist/`.
  - `npm start` runs `node dist/index.js`.
  - `npm run dev` runs `tsc && node dist/index.js`.
- **Docker Image**: `Dockerfile` builds `judge-image` from `debian:bookworm-slim` with `gcc`, `g++`, `python3`, `make`, `libc6-dev`, and user `judge`.
- **Environment Variables (`.env.example`)**:
  - `PORT` (default `3000`)
  - `HOST` (default `0.0.0.0`)
  - `CORS_ORIGIN` (default `*`)
  - `DEFAULT_TIMEOUT_MS` (default `5000`)
  - `DOCKER_IMAGE` (default `judge-image`)

---

## 13. Performance & Scalability
- **Bottleneck**: Every `POST /execute` spawns a fresh Docker container (`docker create` + `docker start` + `docker exec` + `docker rm -f`), which adds container startup overhead per request.
- **Memory/Stdout Buffering**: `runProcess` buffers all `stdout` and `stderr` in memory as strings without a max byte cap; a program printing gigabytes of output before timeout could cause high memory usage in Node.js.
- **Scaling**: Currently single-node synchronous execution. Scaling requires a job queue (e.g., Redis, which is in `package.json` as `ioredis` but unused) and worker pool, or pre-warmed container pools.

---

## 14. External Dependencies & Integrations
- **Docker Engine**: Required on the host for `docker` CLI commands. If Docker is unavailable or `judge-image` is missing, `createContainer` throws and `/execute` returns `500 INTERNAL_ERROR`.
- **Unused Dependencies**: `ioredis` and `@aws-sdk/client-s3` are in `package.json` but not integrated.

---

## 15. Important Technical Decisions
- **Docker CLI via `spawn` vs. Dockerode/HTTP API**: Chose `spawn("docker", ...)` in `src/utils/process.ts` for simplicity and zero extra runtime dependencies. Trade-off: subprocess overhead per Docker command.
- **Workspace Bind-Mount (`-v <path>:/workspace`)**: Avoids `docker cp` overhead by writing files directly on the host and mounting them into the container.
- **Shell Redirection for `stdin` (`sh -c "<cmd> < input.txt"`)**: Used in `execInContainer` when `options.stdinFile` is provided.

---

## 16. Known Issues & Technical Debt
1. **Unbounded `stdout`/`stderr` in `runProcess`** (`src/utils/process.ts`): No output size limit; large outputs can exhaust Node.js heap.
2. **Unused Dependencies & Empty File**: `ioredis`, `@aws-sdk/client-s3` in `package.json`, and empty `src/problem-loader/storage.ts`.
3. **Unwired Modules**: `judge/`, `evaluation/`, and `problem-loader/` are not exposed via any HTTP route.
4. **No Rate Limiting or Auth**: `POST /execute` is completely open.

---

## 17. Testing
- **Test Runner**: Custom lightweight async test harness in `src/tests/execute.test.ts` (no Jest/Vitest).
- **Run Command**: `npm test` (`node dist/tests/execute.test.js` — requires `npm run build` first and a running Docker daemon with `judge-image`).
- **Coverage**: `execute.test.ts` spins up `app` on port `3099` and tests `GET /health`, C++/C/Python execution, `stdin`, compile errors, runtime errors, timeouts, and validation errors.

---

## 18. Feature Development Guide
- **Add a new language**: Add an entry to `SUPPORTED_LANGUAGES` (and optionally `ALIASES`) in `src/languages/config.ts`, and ensure the compiler/runtime is installed in `Dockerfile` (rebuild `judge-image`).
- **Add a new HTTP endpoint**: Create a controller in `src/controllers/`, a route file in `src/routes/`, and mount it in `src/routes/index.ts`.
- **Modify container limits**: Update constants in `src/container/constants.ts` or `buildCreateArgs()` in `src/container/docker.ts`.

---

## 19. Interview-Level Technical Understanding
- **Sandboxing**: Defense-in-depth using `--network none`, `--user judge`, `--cap-drop ALL`, `--security-opt no-new-privileges`, `--pids-limit 128`, `--memory 512m`, `--cpus 1`.
- **Timeout Enforcement**: Two-layer kill—`runProcess` sends `SIGKILL` to `docker exec` on the host, and `execInContainer` immediately calls `docker stop` to terminate the runaway process inside the container.
- **Trade-offs**: Per-request container creation provides strong isolation at the cost of latency; synchronous HTTP execution is simple but needs a queue (`ioredis`) for high concurrency.

---

## 20. Project Context & Quick Reference
- **Purpose**: Sandboxed code compilation & execution server.
- **Stack**: Node.js (ESM), TypeScript, Express, Docker (`judge-image`).
- **Entrypoint**: `src/index.ts` → `src/app.ts` → `src/routes/index.ts`.
- **Main Flow**: `POST /execute` → `executeController` → `ExecutionService.execute` → `createWorkspace` + `prepareWorkspace` → `createContainer` → `compile` (optional) → `execute` → `finally` cleanup.
- **Limitations**: No auth, no rate limiting, no DB, `ioredis`/`@aws-sdk/client-s3` unused, `judge/`/`evaluation/`/`problem-loader/` not wired to HTTP.

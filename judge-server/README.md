# Standalone Code Execution & Judge Server

A secure, isolated, and high-performance online code execution backend built with **TypeScript**, **Node.js**, **Express**, and **Docker**.

Similar to the backends powering online compilers and runners like **Programiz**, **OnlineGDB**, or **LeetCode**, this service allows clients to submit source code directly via an HTTP REST API. The code is compiled (if necessary) and executed inside an isolated, resource-constrained Docker container with input/output capture, time limit enforcement, and automatic sandbox cleanup.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Security & Isolation Model](#security--isolation-model)
3. [Supported Languages](#supported-languages)
4. [API Reference](#api-reference)
    - [`POST /execute`](#post-execute)
    - [`GET /health`](#get-health)
5. [Prerequisites](#prerequisites)
6. [Getting Started](#getting-started)
    - [1. Install Dependencies](#1-install-dependencies)
    - [2. Environment Configuration](#2-environment-configuration)
    - [3. Build Docker Sandbox Image](#3-build-docker-sandbox-image)
    - [4. Build the Application](#4-build-the-application)
    - [5. Run the Server](#5-run-the-server)
    - [6. Run Integration Tests](#6-run-integration-tests)
7. [Directory Structure](#directory-structure)
8. [Adding New Languages](#adding-new-languages)

---

## Architecture Overview

The system is organized into modular layers that separate HTTP transport, orchestration, workspace management, and container execution:

```text
               Client (Frontend / API Caller)
                            │
                            ▼
     ┌─────────────────────────────────────────────┐
     │           Express HTTP Server Layer         │
     │      (app.ts, routes/, controllers/)        │
     └──────────────────────┬──────────────────────┘
                            │ Validated request
                            ▼
     ┌─────────────────────────────────────────────┐
     │              ExecutionService               │
     │        (services/execution.service.ts)      │
     └──────┬───────────────┬───────────────┬──────┘
            │               │               │
            ▼               ▼               ▼
     ┌─────────────┐ ┌─────────────┐ ┌─────────────┐
     │  Workspace  │ │  Languages  │ │  Container  │
     │   Manager   │ │   Config    │ │   Sandbox   │
     └─────────────┘ └─────────────┘ └──────┬──────┘
                                            │
                               ┌────────────┴────────────┐
                               │                         │
                               ▼                         ▼
                        ┌─────────────┐           ┌─────────────┐
                        │  Compiler   │           │  Executor   │
                        │ (g++, gcc)  │           │ (./main, py)│
                        └─────────────┘           └─────────────┘
```

### Execution Lifecycle

1. **Request Validation**: The controller verifies that `language` is supported, `code` is non-empty, and optional parameters (`stdin`, `timeoutMs`) are properly typed.
2. **Workspace Creation**: A unique temporary directory (`workspaces/exec-<timestamp>-<uuid>/`) is provisioned on the host.
3. **Source & Stdin Population**:
    - The submitted source code is written to the language-specific filename (e.g., `main.cpp`, `main.py`).
    - The provided `stdin` is written to `input.txt`.
4. **Container Creation**: A lightweight container is created from `judge-image`, mounting the workspace to `/workspace`.
5. **Compilation (if required)**:
    - For compiled languages (C++, C), the compiler executes inside the container.
    - If compilation fails, stderr is captured and returned immediately with `status: "COMPILE_ERROR"`.
6. **Program Execution**:
    - The program runs with standard input redirected from `/workspace/input.txt`.
    - If execution exceeds `timeoutMs`, the container is stopped immediately, terminating any runaway loops or processes, and returning `status: "TIME_LIMIT_EXCEEDED"`.
    - If execution fails or crashes with non-zero exit code, stderr and exit code are captured and returned with `status: "RUNTIME_ERROR"`.
    - If execution succeeds, stdout and execution duration are returned with `status: "COMPLETED"`.
7. **Cleanup (Guaranteed)**: In a `finally` block, the container is destroyed and the host workspace directory is removed recursively.

---

## Security & Isolation Model

Untrusted code submitted by users is never executed directly on the host machine. The Docker isolation layer enforces the following constraints:

- **Non-Privileged User**: Runs under an unprivileged `judge` user (no root privileges).
- **No Network Access**: Started with `--network none` to prevent port-scanning, outbound requests, and data exfiltration.
- **CPU Limits**: Restricted to single core (`--cpus 1`).
- **Memory Limits**: Capped at `512MB` (`--memory 512m`) to prevent memory exhaustion attacks.
- **PID Limits**: Capped at `128` processes (`--pids-limit 128`) to mitigate fork bombs.
- **Linux Capabilities**: All root capabilities are dropped (`--cap-drop ALL`).
- **No Privilege Escalation**: Enforced with `--security-opt no-new-privileges`.
- **Runaway Process Termination**: Timeout monitor kills the container (`docker stop`) to immediately stop infinite loops and free CPU cores.

---

## Supported Languages

| Language Identifier | Canonical Aliases | Source Filename | Compile Command                       | Execution Command |
| :------------------ | :---------------- | :-------------- | :------------------------------------ | :---------------- |
| `cpp`               | `c++`             | `main.cpp`      | `g++ main.cpp -std=c++20 -O2 -o main` | `./main`          |
| `c`                 | -                 | `main.c`        | `gcc main.c -O2 -o main`              | `./main`          |
| `python`            | `py`, `python3`   | `main.py`       | _(None - Interpreted)_                | `python3 main.py` |

---

## API Reference

### `POST /execute`

Compiles and executes submitted code inside an isolated container.

#### Request Headers

```http
Content-Type: application/json
```

#### Request Body

| Field       | Type     | Required | Description                                              |
| :---------- | :------- | :------- | :------------------------------------------------------- |
| `language`  | `string` | **Yes**  | Language identifier: `"cpp"`, `"c"`, `"python"`, etc.    |
| `code`      | `string` | **Yes**  | Complete source code to compile/run.                     |
| `stdin`     | `string` | No       | Standard input provided to the program (default: `""`).  |
| `timeoutMs` | `number` | No       | Per-execution timeout in milliseconds (default: `5000`). |

#### Example Request

```json
{
    "language": "cpp",
    "code": "#include <iostream>\nusing namespace std;\nint main() {\n    int a, b;\n    cin >> a >> b;\n    cout << a + b << endl;\n    return 0;\n}",
    "stdin": "10 25",
    "timeoutMs": 5000
}
```

#### Response Types

##### 1. Completed Successfully (`200 OK`)

```json
{
    "success": true,
    "status": "COMPLETED",
    "stdout": "35\n",
    "stderr": "",
    "exitCode": 0,
    "executionTime": 181
}
```

##### 2. Compilation Error (`200 OK`)

```json
{
    "success": false,
    "status": "COMPILE_ERROR",
    "stdout": "",
    "stderr": "main.cpp: In function 'int main()':\nmain.cpp:2:14: error: 'x' was not declared in this scope",
    "exitCode": 1,
    "executionTime": 629
}
```

##### 3. Runtime Error (`200 OK`)

```json
{
    "success": false,
    "status": "RUNTIME_ERROR",
    "stdout": "",
    "stderr": "Segmentation fault\n",
    "exitCode": 139,
    "executionTime": 84
}
```

##### 4. Time Limit Exceeded (`200 OK`)

```json
{
    "success": false,
    "status": "TIME_LIMIT_EXCEEDED",
    "stdout": "",
    "stderr": "",
    "exitCode": null,
    "executionTime": 5000
}
```

##### 5. Validation Error (`400 Bad Request`)

```json
{
    "error": "Unsupported or missing language. Supported languages: cpp, c, python"
}
```

---

### `GET /health`

Health check endpoint to verify that the server is operational.

#### Response (`200 OK`)

```json
{
    "status": "ok"
}
```

---

## Prerequisites

- **Node.js**: `v18.0.0` or higher (Node `v26+` tested)
- **npm**: `v9.0.0` or higher
- **Docker**: Docker Engine / Docker Desktop running locally

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Configuration

Copy the example environment file:

```bash
cp .env.example .env
```

Configuration parameters:

```env
PORT=3000                     # HTTP server port
HOST=0.0.0.0                  # Binding host
CORS_ORIGIN=*                 # Allowed CORS origins
DEFAULT_TIMEOUT_MS=5000       # Default execution timeout
DOCKER_IMAGE=judge-image      # Default Docker sandbox image
```

### 3. Build Docker Sandbox Image

Build the Docker image containing GCC, G++, and Python 3:

```bash
docker build -t judge-image:latest .
```

Verify that the image is available:

```bash
docker run --rm judge-image:latest which g++ gcc python3
```

### 4. Build the Application

Compile TypeScript files to `./dist`:

```bash
npm run build
```

### 5. Run the Server

```bash
npm start
```

The server will start listening at `http://0.0.0.0:3000`.

### 6. Run Integration Tests

The test suite runs 9 integration scenarios inside Docker containers (health check, C++ execution, compilation error, runtime error, timeouts, Python execution, input validation, and concurrent isolation):

```bash
npm test
```

---

## Example Usage with cURL

### Execute C++ Code

```bash
curl -X POST http://localhost:3000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "language": "cpp",
    "code": "#include <iostream>\nusing namespace std;\nint main() { int a, b; cin >> a >> b; cout << (a + b) << endl; return 0; }",
    "stdin": "15 30"
  }'
```

### Execute Python Code

```bash
curl -X POST http://localhost:3000/execute \
  -H "Content-Type: application/json" \
  -d '{
    "language": "python",
    "code": "import sys\na, b = map(int, sys.stdin.read().split())\nprint(f\"Result: {a * b}\")",
    "stdin": "7 8"
  }'
```

### Check Health

```bash
curl http://localhost:3000/health
```

---

## Directory Structure

```text
judge-server/
├── Dockerfile                  # Sandbox environment definition (Debian, GCC, G++, Python 3)
├── package.json                # Project dependencies, scripts, and build configuration
├── tsconfig.json               # TypeScript compiler configuration (NodeNext, Strict)
├── .env.example                # Sample environment variables template
│
├── src/
│   ├── index.ts                # Server entry point (starts HTTP server on PORT)
│   ├── app.ts                  # Express application, CORS middleware, route registration
│   │
│   ├── routes/                 # Express route definitions
│   │   ├── index.ts            # Route aggregator
│   │   ├── execute.routes.ts   # POST /execute route definition
│   │   └── health.routes.ts    # GET /health route definition
│   │
│   ├── controllers/            # Request handlers and input validators
│   │   ├── execute.controller.ts # Validates incoming payload and formats execution response
│   │   └── health.controller.ts  # Returns { status: "ok" }
│   │
│   ├── services/               # Business logic layer
│   │   └── execution.service.ts # Manages workspace, container lifecycle, and execution flow
│   │
│   ├── languages/              # Supported language definitions and commands
│   │   ├── config.ts           # Command mapping for cpp, c, and python
│   │   ├── types.ts            # LanguageConfig interface
│   │   └── index.ts
│   │
│   ├── compiler/               # Compilation runner
│   │   ├── compiler.ts         # Runs compilation command inside Docker container
│   │   └── types.ts            # CompileResult interface
│   │
│   ├── executor/               # Program execution runner
│   │   ├── executor.ts         # Runs binary or interpreter with stdin and timeout
│   │   └── types.ts            # ExecutionResult interface and ExecutionStatus enum
│   │
│   ├── container/              # Docker abstraction layer
│   │   ├── constants.ts        # Container limits (CPU, memory, pids, network, security)
│   │   ├── container.ts        # High-level container lifecycle wrapper
│   │   ├── docker.ts           # Low-level Docker CLI execution (create, start, exec, stop, rm)
│   │   └── types.ts            # Container interfaces and execution options
│   │
│   ├── workspace/              # Ephemeral workspace manager
│   │   ├── workspace.ts        # Provisions and cleans up workspace directories and source files
│   │   └── types.ts            # Workspace metadata interfaces
│   │
│   ├── types/                  # API and domain types
│   │   └── execution.ts        # ExecuteRequest and ExecuteResponse contracts
│   │
│   ├── utils/                  # Utility functions
│   │   └── process.ts          # Child process spawner with timeout and cancellation support
│   │
│   └── tests/                  # Automated integration tests
│       ├── execute.test.ts     # Complete integration test suite (9 test cases)
│       ├── container.test.ts   # Docker container sanity tests
│       └── workspace.test.ts   # Workspace provisioning and cleanup tests
```

---

## Adding New Languages

To add a new language (e.g., Java, Rust, or Go):

1. **Install Compiler/Runtime in Dockerfile**:
   Add the required package to `Dockerfile`:

    ```dockerfile
    RUN apt-get update && \
        apt-get install -y --no-install-recommends \
        openjdk-17-jdk-headless && \
        rm -rf /var/lib/apt/lists/*
    ```

    Rebuild the Docker image:

    ```bash
    docker build -t judge-image:latest .
    ```

2. **Register Language in `src/languages/config.ts`**:
   Add the language configuration:

    ```ts
    java: {
      id: "java",
      sourceFile: "Main.java",
      compileCmd: (file: string) => ["javac", file],
      runCmd: () => ["java", "Main"],
    }
    ```

3. **Rebuild the Application**:
    ```bash
    npm run build
    ```
    The new language is now immediately supported by the `POST /execute` endpoint!

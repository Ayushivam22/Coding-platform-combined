# CodeForge

Practice. Compete. Evolve.

CodeForge retains the original React/Vite frontend, Express/PostgreSQL backend and TypeScript/Docker judge. This branch implements the trusted-judging foundation of the requested college platform. End-to-end acceptance is pending. See IMPLEMENTATION_STATUS.md for completed code, actual checks and outstanding features.

## Local setup on Windows

Use Node.js 24+, npm, Docker Desktop with Linux containers and PowerShell. Run these commands from the repository root.

```powershell
node scripts/setup-local.mjs
docker compose up -d postgres
docker build -t codeforge-runner:local judge-server
npm.cmd ci --prefix judge-backend
npm.cmd ci --prefix judge-frontend
npm.cmd ci --prefix judge-server
npm.cmd run build --prefix judge-server
npm.cmd run build --prefix judge-frontend
```

The setup script creates random database and service credentials and a JWT secret. It refuses to overwrite existing environment files. For an existing installation, copy the missing keys from each .env.example and keep the existing DATABASE_URL.

Provision accounts explicitly. Replace the example password before running.

```powershell
Set-Location judge-backend
$env:PROVISION_PASSWORD = 'YOUR-UNIQUE-ADMIN-PASSWORD'
node provision-user.js administrator admin
$env:PROVISION_PASSWORD = 'YOUR-UNIQUE-STUDENT-PASSWORD'
node provision-user.js student1 user
Remove-Item Env:PROVISION_PASSWORD
$env:ALLOW_DEMO_SEED = 'true'
node seed-demo.js
Remove-Item Env:ALLOW_DEMO_SEED
Set-Location ..
npm.cmd run dev
```

Open http://localhost:5173. API uses port 4000. The private judge listens on 127.0.0.1:3000. The root development script starts API, worker, judge and frontend. PostgreSQL runs through Compose. The judge runs on the host so it can mount host workspaces directly.

For separate terminals, use `npm.cmd start --prefix judge-backend`, `npm.cmd run worker --prefix judge-backend`, `npm.cmd start --prefix judge-server` and `npm.cmd run dev --prefix judge-frontend`.

## Existing database migration

Back up the database before upgrading. Startup applies the existing base schema and versioned SQL migrations transactionally under advisory locks. Migration 001 adds queue fields, verified-result flags, publication status, limits, drafts and indexes. Existing rows are retained. Historical verdicts remain unverified and are excluded from trusted statistics and contest standings.

Old test cases default to private. An administrator must explicitly check Public sample on intended examples. Empty suites become drafts. Contest-linked problems are locked against edits. Existing seeded accounts retain their historical passwords, so rotate those credentials before use through the password API with their current password. New installs create no default accounts.

The original importer preserves existing rows and never overwrites curated suites. The original 100-question dataset has unverified provenance. The demonstration seeder creates three original exercises with 21 deterministic cases. Demo cases are visible in source and serve local demonstration.

## Verification

```powershell
npm.cmd test
node --test judge-backend/tests/api.integration.mjs judge-server/tests/docker.integration.mjs
```

The second command reports skips until integration environments are explicitly enabled. Follow docs/TESTING.md to enable them. Dependency-free checks transpile TypeScript with Node's built-in parser for unit testing. A successful `npm.cmd run build --prefix judge-server` is separately required for type checking.

Full builds, database integration, Docker execution and browser workflows remain unverified in this execution environment. Dependency installation failed and the Docker daemon was unavailable.

## Documentation

- IMPLEMENTATION_STATUS.md records scope and delivery state.
- docs/ARCHITECTURE.md explains trusted data flow.
- docs/DATABASE.md describes migration and recovery.
- docs/ONLINE_JUDGE.md covers isolation and execution limits.
- docs/CONTEST_SCORING.md explains the preserved points formula.
- docs/API.md lists request contracts.
- docs/TESTING.md records checks and commands.
- docs/DEPLOYMENT.md covers local operation and publication.
- docs/KNOWN_LIMITATIONS.md lists residual gaps.
- docs/LICENSE_REVIEW.md records dependency metadata and unresolved provenance.

# Testing

Use Node.js 24+ from the repository root.

```powershell
node scripts/check-source.mjs
node --test judge-backend/tests/*.test.js judge-server/tests/*.test.mjs
```

The source check parses backend JavaScript and transpiles judge TypeScript to ignored .checks output for dependency-free tests. It does not type-check TypeScript or compile JSX.

Unit tests cover validation, safe serialization, empty suites, spoofed result fields, authenticated identity, trusted limits, queue admission, deadline boundaries, registration, idempotency, output normalization, actual child-process timeouts and output caps. Intake database tests use a query double.

## Docker integration

Start Docker Desktop and build the runner image first.

```powershell
docker build -t codeforge-runner:local judge-server
node scripts/check-source.mjs
$env:CODEFORGE_DOCKER_TESTS = '1'
node --test judge-server/tests/docker.integration.mjs
Remove-Item Env:CODEFORGE_DOCKER_TESTS
```

These eight cases exercise C, C++, Python, incorrect output, compilation failure, runtime failure, timeout and excessive output.

## API integration

Start all services against a disposable development database and provision an administrator and student. These tests create their own named problem and submissions and preserve those records for inspection.

```powershell
$env:CODEFORGE_API_TESTS = '1'
$env:TEST_API_URL = 'http://127.0.0.1:4000'
$env:TEST_ADMIN_USER = 'administrator'
$env:TEST_ADMIN_PASSWORD = 'YOUR-ADMIN-PASSWORD'
$env:TEST_STUDENT_USER = 'student1'
$env:TEST_STUDENT_PASSWORD = 'YOUR-STUDENT-PASSWORD'
node --test judge-backend/tests/api.integration.mjs
Remove-Item Env:CODEFORGE_API_TESTS
Remove-Item Env:TEST_ADMIN_PASSWORD
Remove-Item Env:TEST_STUDENT_PASSWORD
```

This workflow verifies publication, role denial, sample filtering, forged verdict rejection, hidden-case judging, ownership and solved history.

## Recorded results

See test-results.txt for the final execution receipt. Dependency installation failed in all three services. Offline npm reported missing cache entries. Normal installation reported an npm exit-handler failure in the restricted environment. Docker Desktop's Linux daemon pipe was unavailable.

Therefore PostgreSQL migrations, API integration, real Docker verdicts, Vite build, full TypeScript checking, browser behavior, queue lease recovery, concurrent scoring and memory enforcement remain unverified. The opt-in suites are explicitly skipped by default.

Required follow-up regression cases include worker crash/recovery, stale lease fencing under real concurrency, duplicate contest mirroring, historical migration fixtures and frontend draft/navigation races.

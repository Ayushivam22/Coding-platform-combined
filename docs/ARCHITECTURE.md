# Architecture

The browser sends source, language, problem ID and an optional idempotency key. The backend loads the user and problem, checks eligibility and persists a queue job with a private evaluation snapshot. A separate worker claims jobs and calls the authenticated judge. Final result writes are fenced by the lease token.

```mermaid
flowchart TD
  Browser["React workspace"] --> API["Express API"]
  API --> DB[("PostgreSQL")]
  DB --> Worker["Queue worker"]
  Worker --> Judge["Private judge"]
  Judge --> Container["Fresh Docker case container"]
  Judge --> Worker
  Worker --> DB
  Browser --> Poll["Authenticated result polling"]
  Poll --> API
```

PostgreSQL provides durable queue storage and atomic admission without introducing Redis. SKIP LOCKED avoids concurrent claims of the same row. A stale worker may finish after another claim, but its lease token cannot commit a result. Infrastructure retries are bounded at three claims.

The previous judgeSubmission implementation expected a combined C++ driver and file-backed suite. The official path now uses judge/trusted.ts with the existing language registry and workspace lifecycle. It accepts trusted backend snapshots and compiles once. Legacy modules remain for compatibility with existing development tests, while public service routing points to the trusted path.

The browser never connects to Docker or receives the service token.

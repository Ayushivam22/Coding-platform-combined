# API contracts

All protected routes accept the HttpOnly session cookie or a Bearer token. Role and account state are loaded from the database for each request.

| Method and path | Purpose |
| --- | --- |
| POST /api/auth/login | Username/password authentication |
| POST /api/auth/logout | Revoke account sessions and clear cookie |
| GET /api/auth/me | Current authenticated account |
| POST /api/auth/password | Change password using currentPassword and password |
| GET /api/problems | Student sample-only view or admin management view |
| POST /api/problems | Admin problem creation with validated test suite |
| PUT /api/problems/:id | Admin edits to unlinked problems |
| DELETE /api/problems/:id | Admin removal when no submissions or contest links exist |
| POST /api/submissions | Queue practice evaluation |
| GET /api/submissions | Own history, 50 rows, offset supported |
| GET /api/submissions/:id | Own submission status and safe result |
| POST /api/execute | Authenticated custom execution |
| GET /api/solved | Complete verified solved IDs |
| GET /api/leaderboard | College solved-count rankings, 50 rows, offset supported |
| GET or PUT /api/drafts/:problemId/:language | Read/save own source draft |
| GET /api/profile | Verified aggregate statistics and recent history |
| PUT /api/profile | Display name and bio |
| GET /api/admin/queue | Admin queue metadata |
| GET /api/health | Database and judge-image readiness |
| GET or POST /api/contests | List or admin create |
| GET, PUT or DELETE /api/contests/:id | Detail or admin management |
| POST /api/contests/:id/register | Register current account |
| POST /api/contests/:id/submit | Queue ranked evaluation |
| GET /api/contests/:id/leaderboard | Verified points standings |

Submission body contains problemId, language, code and optional requestId. Identity, verdict, elapsed time, score and test counts from clients are ignored. A successful queue write returns HTTP 202 with its persistent ID. Repeat requests with the same key and identical payload return the existing row.

A test case contains input, expectedOutput and optional isSample. Only isSample exactly true makes a case public. Problem management accepts timeLimitMs, memoryLimitMb and publicationStatus.

Private judge routes are POST /judge, POST /execute and GET /health. They require the configured service token. Service tokens must never appear in Vite variables.

Legacy submissions are labelled LEGACY_UNVERIFIED in submission responses. Existing raw data stays preserved in PostgreSQL.

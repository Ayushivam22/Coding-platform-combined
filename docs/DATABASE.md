# Database

Migration 001 extends existing tables without deleting user, problem or submission rows. The schema_migrations table records each applied filename. SQL changes and the migration marker commit together. Startup serializes base-schema creation and migration application.

| Table | Added responsibilities |
| --- | --- |
| users | Active account flag and token revocation version |
| problems | Publication state and execution limits |
| submissions | Trusted snapshot, queue lease, retries, request key, verification and diagnostics |
| contest_submissions | Verified result flag and unique link to practice submission record |
| code_drafts | Per-user/problem/language source with update timestamp |
| schema_migrations | Version history |

```mermaid
erDiagram
  users ||--o{ submissions : owns
  users ||--o{ code_drafts : saves
  contests ||--o{ submissions : receives
  submissions ||--o| contest_submissions : mirrors
  contests ||--o{ contest_problems : includes
  problems ||--o{ contest_problems : selected
```

Submissions retain problem ID text as in the original schema. The admission transaction reads and locks the actual problem. Problem deletion is prevented once submissions or contest links exist. Queued snapshots are removed when a final result is stored to reduce retention of private cases.

Database restore and rollback should use a verified backup. No automatic destructive downgrade or reset is included. Migration behavior on an existing PostgreSQL installation remains unverified.

A worker crash leaves its lease recoverable after 15 minutes. Each successful result and contest mirror commit in one transaction. Idempotency keys are unique per account. Reusing a key with different source or context returns HTTP 409.

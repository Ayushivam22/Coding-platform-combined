# CodeForge trusted judging foundation and submission integrity fixes

Practice and contest APIs previously trusted client-generated verdicts, and students received the complete evaluation suite. This change queues source submissions, loads trusted tests server-side and records only worker-verified results for statistics and contest standings.

The existing React/Vite, Express/PostgreSQL and TypeScript/Docker architecture remains. New work adds a PostgreSQL queue, migration runner, authenticated private judge, one compilation per submission, separate case containers, execution/output limits, legacy-result exclusion and frontend polling/drafts.

Problem administration supports public-sample flags, publication state and execution limits. Existing contest timing and scoring are protected through server admission checks, immutable linked problems and verified result filters. New installs require explicit account provisioning and long service/JWT secrets.

No new runtime dependency was introduced. Migration 001 retains existing data and marks historical verdicts unverified. Existing cases default to private. Operators must choose public samples and rotate old default account passwords.

Run setup and tests using README.md and docs/TESTING.md. The dependency-free test receipt is in docs/test-results.txt. Full builds, database integration, Docker execution and browser verification remain blocked in the authoring environment.

This PR is a foundation checkpoint. Faculty assignments, ratings/finalization, complete administrative/student interfaces, institutional analytics and full redesign remain open in IMPLEMENTATION_STATUS.md. The draft must stay unmerged until the owner reviews it and completes the blocked integration checks.

Breaking behavior includes required secrets, authenticated problem reads, backend-proxied execution, server-side verdicts, private legacy cases and exclusion of legacy results from rankings.

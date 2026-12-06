# Known limitations

- The complete requested competitive programming and faculty platform is unfinished. This branch focuses on trusted submission infrastructure and its existing UI integration.
- Dependency installation, full builds, browser workflows, PostgreSQL migrations and Docker integration could not be verified in the execution environment.
- Docker resource flags and cleanup paths require tests on Docker Desktop and Linux. The measured duration includes container startup. Peak memory is unavailable, and memory-specific verdicts are not emitted.
- A process crash can leave host workspaces. The in-container timeout limits execution, while recovery and cleanup still need operational validation.
- Login throttling is in-process. Multi-instance deployment needs shared rate limits.
- Test suites stored in source are known demo data. Historically exposed cases cannot become secret retroactively. Real contests require new private cases and verified problem provenance.
- Only original user/admin roles are supported. Faculty roles, departments, batches, assignments, grading, bulk onboarding and privacy controls remain pending.
- The college leaderboard and queue monitor currently have API endpoints only. Complete UI, pagination controls, ratings, finalization, frozen standings and dashboards remain pending.
- Existing design and navigation are retained with targeted fixes and CodeForge naming. The requested full visual redesign, light theme, editor preferences, mobile checks and accessibility audit remain pending.
- Same-device drafts prefer local storage. Cross-device conflict reconciliation is not implemented.
- Old default accounts must have their historical credentials rotated by the operator. Default account creation has been removed.
- Original problem dataset and repository licensing need owner confirmation. No license is assigned on the owner's behalf.

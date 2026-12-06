# Local deployment and publication

The supported target for this checkpoint is a developer laptop with Node.js 24+ and Docker Desktop Linux containers. See the root README for exact commands.

PostgreSQL is bound to loopback through Compose. The API uses port 4000, frontend 5173 and judge 3000. The judge binds to loopback and requires a long shared service token. Keep the runner image local and build it before starting the service.

Set DATABASE_SSL=true for PostgreSQL connections requiring certificate verification. For localhost Compose, leave it false. Set FRONTEND_URL to the actual browser origin. Production cookies require HTTPS when NODE_ENV=production.

The setup script generates environment files only when all target files are absent. An existing environment must be updated manually from templates. Never reset the persistent database volume to apply a migration.

## Publish the prepared feature branch

The connected integration refused branch creation with HTTP 403. No remote branch or PR was created during this run.

After repository write access is available, publish the local branch with ordinary Git.

```powershell
git switch feature/vinayak-codeforge-upgrade
git fetch origin main
git push -u origin feature/vinayak-codeforge-upgrade
```

If the remote feature branch has appeared meanwhile, compare it before publishing. Use a new branch name for unrelated remote work. Never force-push.

Open a draft PR against main using the prepared docs/PR_DESCRIPTION.md. The draft title should reflect this foundation checkpoint. The repository owner reviews and merges it.

The local repository contains a verified shallow upstream commit plus the new development commits. A normal fetch can retrieve additional history. A mail patch can also be applied to a fresh clone at the recorded starting commit.

## Troubleshooting

A 503 health response can mean Docker is stopped, the runner image is missing, the token differs, or PostgreSQL is unavailable. QUEUED jobs require the separate backend worker. A failed judge call is retried at most three times.

After stopping all CodeForge processes, inspect containers with the codeforge.managed=true label before manually removing stale containers. Only remove workspaces under the judge-server/workspaces directory that belong to stopped CodeForge jobs.

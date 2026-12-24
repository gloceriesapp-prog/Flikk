---
name: pre-push
description: Run the same checks CI runs for every app changed on this branch, before pushing or opening a PR.
---

# Pre-push checks (mirror of .github/workflows/ci.yml)

1. Bring in main: `git fetch origin && git merge origin/main` (resolve conflicts, never rebase a shared branch).
2. Find changed apps: `git diff --name-only origin/main...HEAD`.
3. Run, inside each changed app folder:

| Changed | Commands |
|---|---|
| `backend/` | `node scripts/migrations.mjs` · `pnpm run lint` · `pnpm exec tsc --noEmit -p tsconfig.json` · `pnpm test` |
| `apps/customer/` | `npm run typecheck` · `npm run lint` · `npm test -- --runInBand --watchman=false` |
| `apps/partner/`, `apps/rider/` | `npx tsc --noEmit` · `npx eslint .` · rider also `npm test` |
| `apps/admin/`, `landing/`, `catalogue/`, `partner-dashboard/` | `npx next typegen` · `npx tsc --noEmit` · `npx eslint src` |
| `packages/`, `.github/`, `scripts/` | treat as shared: run backend + customer at least |

4. Secrets: `gitleaks detect --redact --no-banner` if installed. The repo is public.
5. Re-read your own diff (`git diff origin/main...HEAD`) for debug code, stray files, secrets, and docs that should have changed.
6. Report exactly which commands ran and their result. Never say "passed" for something you didn't run.

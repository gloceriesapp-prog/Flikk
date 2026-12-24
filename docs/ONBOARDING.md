# Onboarding — ship a small change on day 1

## 1. Get the code
```bash
git clone https://github.com/gloceriesapp-prog/Flikk.git && cd Flikk
```
Read `CLAUDE.md`, `ARCHITECTURE.md`, `docs/WORKFLOW.md`, `docs/glossary.md`.

## 2. Install (each app uses its own package manager — see docs/decisions/0004)
```bash
npm ci                                   # root: partner + rider workspaces
(cd apps/customer && npm ci)
(cd backend && pnpm install --frozen-lockfile)
(cd apps/admin && pnpm install --frozen-lockfile --ignore-workspace)
(cd apps/landing && pnpm install --frozen-lockfile --ignore-workspace)
```

## 3. Environment
- Copy `.env.example` to `.env.local` in `backend/` and `apps/customer/`. Ask the owner for **staging** values. Never use production keys locally.
- Or run everything against a local Supabase: `npm run local:setup` (needs Docker, Supabase CLI, psql — see `scripts/local-setup.mjs`).
- Customer app details: `apps/customer/LOCAL_DEVELOPMENT.md`.

## 4. Run
```bash
(cd backend && pnpm dev)
(cd apps/customer && npm start)
(cd apps/admin && pnpm dev)
```

## 5. Check (same as CI)
See the table in `CLAUDE.md`, or ask Claude to run the `pre-push` skill.

## 6. Claude Code
- Shared settings, hooks, skills and agents are in `.claude/` and load automatically.
- Personal notes: `CLAUDE.local.md` (git-ignored). Personal settings: `.claude/settings.local.json` (git-ignored by Claude Code).
- Skills: `new-migration`, `new-screen`, `new-api-route`, `pre-push`, `release`. Agents: `explorer`, `reviewer`, `security`.
- Hooks need `bash`, `jq`, `node` and `git` on your PATH.

## Troubleshooting
- **`hooks/error-capture.sh: No such file or directory`** after commands: a hook in your personal `~/.claude/settings.json` points at a file that doesn't exist. Open that file and remove the hook (or fix its path). The shared hooks in this repo live in `.claude/hooks/`.
- **Stop hook keeps failing:** read its message; it lists the failing command. To bypass for one session (e.g. no dependencies installed), set `CLAUDE_SKIP_VERIFY=1`. CI still runs everything.

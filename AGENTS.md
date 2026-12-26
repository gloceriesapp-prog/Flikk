# AGENTS.md — Gloceries

Hyperlocal delivery app for Udupi and Mangaluru. **Read `CLAUDE.md` first**: its rules apply to every agent, not only Claude. Then read the `CLAUDE.md` (and `AGENTS.md`) of the app you are changing.

## Never
- Run SQL, migrations or scripts against production (`glocr-main`) or the retired projects. See `ENVIRONMENTS.md`.
- Commit secrets, `.env` files or customer data. This repository is public.
- Push to `main` or force push.
- Compute or trust money amounts on the client. Every money change needs a test.
- Invent prices, discounts, ratings or delivery times in app text.

## Before building
- Check "Existing systems" in `ARCHITECTURE.md` and extend what exists.
- Plan first if the change touches more than 5 files, or money, auth, RLS or migrations.

## Checks
Run the checks listed in `CLAUDE.md` for the apps you changed. Say what you did not run. Claude Code hooks do not run for other agents, so run them yourself.

## Save tokens
- Search first and read only the lines you need.
- Skip `node_modules`, lockfiles, build output and large catalogue or translation JSON.
- Show only failing test output.
- Run tests for the changed app, not every app.
- Keep replies short and don't repeat unchanged code.

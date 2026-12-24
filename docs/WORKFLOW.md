# Workflow — how we change code (people and Claude)

## One task = one branch = one worktree = one small PR

```bash
git fetch origin
git worktree add ../flikk-<topic> -b claude/<topic> origin/main   # or your-name/<topic>
cd ../flikk-<topic>
```

Several Claude sessions can run side by side, each in its own worktree, without touching each other's files. Remove the worktree after merge: `git worktree remove ../flikk-<topic>`.

## Steps

1. **Understand.** Read `CLAUDE.md`, the app's `CLAUDE.md`, `ARCHITECTURE.md` (Existing systems) and the relevant `backend/*.md`.
2. **Plan first** (Claude: plan mode) when the change touches more than 5 files, or any money, order, auth, RLS or migration code. Get the plan approved.
3. **Build** following `docs/golden/` and the skills (`new-migration`, `new-screen`, `new-api-route`).
4. **Check** with the `pre-push` skill (same commands as CI). The Stop hook runs the fast version automatically.
5. **Review.** Money/order/auth: run the `reviewer` agent. Auth/RLS/secrets/personal data: run the `security` agent.
6. **Docs.** Changed how something works? Update the matching `CLAUDE.md`, `ARCHITECTURE.md`, skill or decision file in the same PR.
7. **PR.** Merge the latest `main` into your branch first, fill in the PR template, keep it small (aim < 400 changed lines excluding generated files).

## Never

- Commit directly to `main`, force-push someone else's branch, or merge with red CI.
- Run anything against production Supabase.
- Mix a refactor and a behaviour change in one PR.
- Restyle or reformat files you aren't otherwise changing (most files are not prettier-formatted yet; a format-only PR per app is a separate decision).

## Who approves

`.github/CODEOWNERS` decides. Money, payments, auth, migrations and checkout need the owner's review.

---
name: new-migration
description: Add a Postgres migration to backend/migrations with RLS, grants, indexes and the manifest regenerated. Use whenever a table, column, view, function, policy or index changes.
---

# New migration

Never run it against production (`glocr-main`). A human applies production migrations.

1. **Check first.** Read `ARCHITECTURE.md` (Existing systems) and grep `backend/migrations` for the table. Extend existing tables before adding new ones.
2. **Name:** `backend/migrations/<YYYYMMDDHHMMSS>_<snake_case_what>.sql`, timestamp later than the newest file.
3. **Copy the shape** of `backend/migrations/20261223100000_affiliates.sql`:
   ```sql
   -- What and why, in two or three plain lines.
   BEGIN;
   SET LOCAL lock_timeout = '5s';
   SET LOCAL statement_timeout = '60s';
   -- DDL here
   COMMIT;
   ```
4. **Rules:**
   - Every new table: `alter table … enable row level security;`
   - Server-only table: no policies, and `revoke all on table … from anon, authenticated;`
   - Views: `with (security_invoker = true)`.
   - Functions: `set search_path = ''` (or `public, pg_temp`) and fully qualified names; `security definer` only when needed.
   - Index every foreign key you add. `check` constraints for enums, lengths and phone format (`^\+91[0-9]{10}$`).
   - Money columns: match the type of existing money columns (check `orders`), never `float`/`real`.
   - **Backward compatible:** the running backend must keep working. Add columns nullable or with a default; drop or rename only in a later migration after code stops using them.
5. **Regenerate the manifest:** `cd backend && node scripts/migrations.mjs --write`, then `node scripts/migrations.mjs` to verify.
6. **Test locally:** `npm run local:setup` at the repo root applies all migrations to local Supabase. Add or update a test under `backend/src/**` or `backend/tests/sql/` for the behaviour.
7. Ask the `security` agent to review. Mention in the PR that a human must apply it to production before (or with) the backend deploy.

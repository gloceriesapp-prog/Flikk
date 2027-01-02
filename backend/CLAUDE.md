# Backend — backend/

Node + Express (TypeScript strict) + Supabase (service role). pnpm. One API for all apps. Entry: `src/index.ts` (routers mounted there).

## Folders (src/)
- `routes/` — Express routers, thin: validate, auth/role, call lib, shape response.
- `lib/` — business logic (checkout quote, pricing, commission, trips, dispatch, promos, affiliates…), each with a `*.test.ts`.
- Feature modules with their own folder: `payments/`, `welcome-delivery/`, `promotions/`, `customer-experience/`, `notifications/`, `auth/`, `security/`, `payouts/`, `workers/`.
- `middleware/auth.ts` — `requireAuth`, `requireRole`. `lib/errors.ts` — `AppError(status, code, message)`.
- `migrations/` — timestamp-named SQL + `manifest.json`. `tests/sql/` — real-Postgres concurrency/permission tests used by CI.
- `scripts/` — migration tools, disposable-Postgres test scripts (e.g. `test-welcome-delivery.mjs`).
- Optional helper servers (`REMBG_URL`, `UPSCALE_URL`): an upload never fails when they are unset or down.
- Subsystem notes: `*.md` in this folder (CHECKOUT_QUOTES, PAYMENTS, PAYOUTS, ORDER_SAFETY, COMMERCE_SECURITY…). Read the relevant one first.

## Rules
- Check `ARCHITECTURE.md` → Existing systems before adding a module.
- Every route: auth + role check, input validation, `AppError` for expected failures, never leak whether a phone/user exists on public routes.
- Money only in the quote/checkout path; integer-safe rounding (`round2`); a test for every money change.
- Races: state changes use atomic conditional updates or DB functions, never read-then-write in JS.
- Migrations: use the `new-migration` skill. RLS on every table. Never apply to production.
- Logs: no phone numbers, tokens or payment details (`lib/logger.ts`).

## Checks
```bash
pnpm exec tsc --noEmit -p tsconfig.json && pnpm run lint && pnpm test && node scripts/migrations.mjs
```
DB-level suites run in CI (`commerce-security` job); locally they need Docker/Postgres.

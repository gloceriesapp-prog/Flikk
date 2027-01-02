# Backend — backend/

Node + Express (TypeScript strict) + Supabase (service role). pnpm. One API for all apps. Entry: `src/index.ts` (routers mounted there).

## Folders (src/)
- `routes/` — Express routers, thin: validate, auth/role, call lib, shape response.
- `lib/` — business logic (checkout quote, pricing, commission, trips, dispatch, promos, affiliates…), each with a `*.test.ts`.
- Feature modules with their own folder: `payments/`, `welcome-delivery/`, `promotions/`, `customer-experience/`, `notifications/`, `auth/`, `security/`, `payouts/`, `workers/`.
- `middleware/auth.ts` — `requireAuth`, `requireRole`. `lib/errors.ts` — `AppError(status, code, message)`.
- `migrations/` — timestamp-named SQL + `manifest.json`. `tests/sql/` — real-Postgres concurrency/permission tests used by CI.
- `scripts/` — migration tools, disposable-Postgres test scripts (e.g. `test-welcome-delivery.mjs`).
- Subsystem notes: `*.md` in this folder (CHECKOUT_QUOTES, PAYMENTS, PAYOUTS, ORDER_SAFETY, COMMERCE_SECURITY…). Read the relevant one first.

## Rules
- Check `ARCHITECTURE.md` → Existing systems before adding a module.
- Every route: auth + role check, input validation, `AppError` for expected failures, never leak whether a phone/user exists on public routes.
- Money only in the quote/checkout path; integer-safe rounding (`round2`); a test for every money change.
- Races: state changes use atomic conditional updates or DB functions, never read-then-write in JS.
- Migrations: use the `new-migration` skill. RLS on every table. Never apply to production.
- Logs: no phone numbers, tokens or payment details (`lib/logger.ts`).
- Partner period reports: existing `/partner/earnings/summary` accepts `period=today|week|month|all`; no query retains its old response. The service-only read-only `store_money_period_summary` RPC keeps existing all-time balance and aggregates frozen delivered gross sales / recorded paid-at payouts within IST calendar periods, inclusive start/exclusive now. No payout-page summation or transfer writes. Apply `20261229140000_store_period_reporting.sql` before this backend change; production is human-only. Tests: `python3 scripts/test-store-reporting.py` uses a disposable local database.
- Order references/packing snapshots: `20261229160000_order_identification_and_packing_reminders.sql` changes only the default for new references to mixed two-letter/five-digit/four-digit codes, retaining existing GLO references, their allocator/sequence and UUID keys. Dedicated service-only sequence + coprime permutation has 547,560,000,000 allocations and fails closed at exhaustion; references are not credentials. New first acceptances freeze presentation packing_reminder_minutes=35 if any product.is_veg is false, otherwise5; preaccepted imports/history remain null for explicit catalog fallback. This does not change SLA/refunds/deadlines. Disposable local tests: `python3 scripts/test-order-identification.py`. Production application remains human-only.
- Order response policy: migration `20261229150000_partner_order_response_policy.sql` snapshots version 1 and a five-minute deadline for new ordinary visible orders. Existing/scheduled/bulk policies are preserved, including two-step COD scheduling. Existing `enqueue_accept_reminders` escalates once per owner/active staff recipient in the final minute; existing no-response RPC owns race-safe cancellation/refunds/stock release. Both queues poll every 15 seconds within the idle egress budget; acceptance rejects at the exact server deadline, independently of worker lag. Test with `python3 scripts/test-partner-response-policy.py` (disposable local database). Production migration application is human-only.
- Store identification: `stores.store_code` is a permanent, unique `AD-4827`-style code allocated by the database trigger on all inserts. Migration `20261229120000_store_identification_codes.sql` adds/backfills codes; `20261229130000_mix_store_identification_codes.sql` converts the initial sequential format once and uses a bijection over 6,084,000 allocations (including burned counters), with digits 1000–9999. This mixed order is cosmetic, not a security boundary. Do not accept or update codes in API writes; UUID IDs remain relational keys. Deploy both migrations before backend/admin code selecting `store_code`; production application is human-only.

## Checks
```bash
pnpm exec tsc --noEmit -p tsconfig.json && pnpm run lint && pnpm test && node scripts/migrations.mjs
```
DB-level suites run in CI (`commerce-security` job); locally they need Docker/Postgres.
Short store ID regression suite: `python3 scripts/test-store-identification.py` (uses only Colima's local Supabase container and a disposable test database; does not modify application data).

## Packing / partial shortages

Extend `src/fulfilment/` and the existing refund worker, not a separate payment system. `partner_packing_command` saves desired state with revision/idempotency; `partner_ready_order` and a trigger block incomplete packing. New checkout transactions freeze commission rates/cap. Original capture totals and purchased lines remain unchanged; fulfilment fields supply revised customer/rider bills and delivered store settlement. Shortages create exact per-attempt debts and payment-wide reservations. Other leg refunds never settle this attempt. COD uses `cod_cash_due`. Manual/retry resolution is exact-amount and audited; an uncertain frozen request must reconcile with its original key before any new retry or manual payment; manual_full reconciles only the unrefunded cancellation remainder. Production application remains human-only.

Run `python3 scripts/test-partner-fulfilment.py --rebuild` for full-schema transactional and concurrent checks in the guarded disposable local Supabase database. No payment network calls.

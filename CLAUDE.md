# CLAUDE.md — Gloceries

Gloceries ("Local Shops at Home") is a hyperlocal delivery app for coastal Karnataka (Udupi and Mangaluru). Customers order from real local shops; local riders deliver. No owned inventory, no dark stores.

Read these before any non-trivial change:
- `ARCHITECTURE.md` — apps, modules, order lifecycle, and the **Existing systems** table
- `docs/WORKFLOW.md` — branches, PRs, plan mode
- `docs/glossary.md` — words we use (order vs trip, slot, ladder, lead…)
- `docs/golden/README.md` — the example file to copy for each pattern
- `docs/decisions/` — decisions already made; don't reopen them without a new decision file
- The `CLAUDE.md` inside the app you are changing

## Apps

| Path | What | Stack | Package manager |
|---|---|---|---|
| `apps/customer` | Customer app | Expo 57, RN 0.86, React 19, NativeWind 4, React Query 5, Zustand 5 | npm |
| `apps/partner` | Shop owner app | Expo (npm workspace from root) | npm (root) |
| `apps/rider` | Rider app | Expo (npm workspace from root) | npm (root) |
| `apps/admin` | Founder/ops dashboard | Next.js 16 | pnpm (own lockfile) |
| `apps/landing` | gloceries.com website | Next.js 16 | pnpm (own lockfile) |
| `apps/partner-dashboard` | Older partner web dashboard | Next.js | pnpm |
| `backend` | One Express API for every app | Node + Express + Supabase (Postgres, Auth, Storage) | pnpm |
| `packages/*` | Small shared modules (welcome-delivery config, promotions, shared config…) | plain JS/TS | — |

Next.js apps: this is NOT the Next.js you know. Read `node_modules/next/dist/docs/` in that app before writing Next code (see each app's AGENTS.md).

## Hard rules (never break)

1. **Extend, don't duplicate.** Before building a feature, check the Existing systems table in `ARCHITECTURE.md`. If a system exists (welcome offer, promos, checkout quote, payments…), extend it.
2. **Production is off-limits.** Never run SQL, migrations or scripts against production Supabase `glocr-main` (`xzaldrqsrvwmxntgrvgc`). The retired projects `gloceries-mumbai` (`cdnfpaolzkpqetmmpyzh`) and `Flikk` (`bjlknohjdnemxwwoxcsv`) are never written to either. Use staging (`qgbuvydwcgjthwqxqylk`) or local Supabase. A human applies production migrations. Source of truth: `ENVIRONMENTS.md`.
3. **Money is computed on the server only**, inside the quote → checkout-attempt flow. Never trust an amount from a client. Every money change needs a test.
4. **Every table has RLS on.** Server-only tables: RLS on, no policies, `revoke all … from anon, authenticated`. Views: `with (security_invoker = true)`.
5. **Payments: Razorpay, test mode** for any development. Contract in `backend/PAYMENTS.md`.
6. **No secrets in code, docs, logs or commits.** Env var names only. **This repository is PUBLIC on GitHub**: everything committed, including history, is readable by anyone. Never commit keys, customer data, exports, screenshots with real people, or pricing sheets (`docs/plans`, `docs/prompts`, `docs/pricing` stay local).
7. **Customer personal data is masked** in admin and logs (phone `98XXX XX321`). Full values only through an audited action.
8. **Copy:** never invent prices, discounts, ratings, delivery times or claims. Use placeholders: `₹[XX]`, `[X] min`, `[Shop name]`. No health claims (FSSAI).
9. **Migrations** are timestamp-named files in `backend/migrations/`; after adding one run `node scripts/migrations.mjs --write` in `backend/`. Use the `new-migration` skill.
10. **TypeScript strict.** No `any` without a comment saying why.

## Design (as the code is today)

- Font: **Figtree** (`apps/customer/src/theme/fonts.ts`).
- Colours live in `apps/customer/src/theme/tokens.ts`. Action controls (Add, quantity, cart, pay) use `actionColors` (currently `#F81947`). Brand: lime `#A8D93A`, ink `#101C10`.
- Many files still hard-code hex colours. In files you touch, use tokens instead. Don't restyle files you aren't changing.
- Which colour should lead (brand green vs the current action colour) is an **open decision**: `docs/decisions/0005-action-colour.md`. Don't change it on your own.

## Scope

Out of scope until the owner says otherwise: live GPS tracking in the customer app (rider app final leg only), multi-city, POS inventory sync, AI ordering. If a task seems to need one of these, stop and ask.

## Checks — run before saying "done"

The Stop hook (`.claude/hooks/verify.sh`) runs typecheck + lint + related tests for the apps you changed and won't let you finish while they fail. It is a convenience: skip it once with `CLAUDE_SKIP_VERIFY=1`. Hooks need `jq` (`brew install jq`). Other hooks: `no-main.sh` blocks commits on `main`; `format.sh` runs prettier only on new or already-formatted files. **CI (`.github/workflows/ci.yml`, job `ci-gate`) plus branch protection is the real gate.**

| App | Commands (run inside the app folder) |
|---|---|
| backend | `pnpm exec tsc --noEmit -p tsconfig.json` · `pnpm run lint` · `pnpm test` · `node scripts/migrations.mjs` |
| customer | `npm run typecheck` · `npm run lint` · `npm test -- --runInBand` |
| partner / rider | `npx tsc --noEmit` · `npx eslint .` · rider: `npm test` |
| admin / landing | `npx next typegen` · `npx tsc --noEmit` · `npx eslint src` |

Use the `pre-push` skill to run the same checks CI runs.

## Working style

- Plan first (plan mode) when a change touches more than 5 files, or any money, auth, RLS or migration code.
- Small PRs, one task per branch. See `docs/WORKFLOW.md`.
- When you change how something works, update the matching `CLAUDE.md`, `ARCHITECTURE.md`, skill or decision file **in the same PR**.
- Ask the `reviewer` agent to review money/order/auth changes, and the `security` agent for anything touching auth, RLS, secrets or personal data.
- Say what you verified and what you didn't. Never claim a check passed without running it.

Personal notes go in `CLAUDE.local.md` (git-ignored).

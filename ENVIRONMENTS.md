# Environments: local, staging, production

The target flow is **local → staging → production**. **There is no staging backend today**: the `flikk-staging` database is paused, so changes go from local to `main`, which deploys to production. Test on a real phone against your local backend first. Only production has real customers, real money and real SMS.

| | Local | Staging | Production |
|---|---|---|---|
| Purpose | Build and debug | End-to-end test before release | Real customers |
| Database (Supabase) | `npm run local:setup` (local Supabase in Docker) | `flikk-staging` (`qgbuvydwcgjthwqxqylk`, Singapore), paused | `glocr-main` (`xzaldrqsrvwmxntgrvgc`, Mumbai). `gloceries-mumbai` (`cdnfpaolzkpqetmmpyzh`) and the Seoul project `Flikk` (`bjlknohjdnemxwwoxcsv`) are retired: kept as a fallback, never written to |
| Backend + worker | `pnpm dev` / `pnpm dev:worker` in `backend/` | None yet | AWS Lightsail, Mumbai (`backend/deploy/lightsail`, deployed from `main`) |
| Mobile apps | Dev build, `.env.local` → your LAN IP | EAS profile `preview` → APK on test phones | EAS profile `production` → Play Store |
| EAS variables | none (`.env.local`) | EAS environment `preview` | EAS environment `production` |
| Admin panel | `pnpm dev` in `apps/admin` | Vercel preview pointed at staging | Vercel production |
| Payments | Razorpay test mode | Razorpay test mode | Razorpay live |
| Phone OTP | Backend → MSG91 (no keys: code printed in the backend log); test numbers 9100000001/2/3 = 123456 | Backend → MSG91; test numbers from `LOGIN_TEST_OTPS` | Backend → MSG91; test numbers from `LOGIN_TEST_OTPS` |
| Data | `backend/seed/dev-seed.sql` | `backend/seed/dev-seed.sql` + your test accounts | Real |

## Guard rails already in the code

- **Laptop backends can't use the production database.** The backend refuses to start against the production project unless `NODE_ENV=production`, which only the Docker image sets, or you set `ALLOW_PRODUCTION_DATABASE=true` on purpose.
- **`db-migrate.mjs` won't touch production by accident.** It needs `--production` plus `CONFIRM_PRODUCTION=xzaldrqsrvwmxntgrvgc`, and it never loads seed data there.
- **Migrations are tracked.** Every applied migration is recorded in `ops.applied_migrations` with its checksum. Editing a migration after it was applied anywhere fails loudly.
- **Release app builds need a real HTTPS API URL.** The check runs on the EAS builder, so a local `.env.local` can't leak into a Play Store build.

## One-time setup

### Tools (macOS)

```
brew install libpq && brew link --force libpq   # psql, used by db-migrate
brew install supabase/tap/supabase              # local Supabase (needs Docker Desktop)
```

### Run everything locally

One command starts local Supabase, writes every app's `.env.local`, and loads the schema and test data:

```
npm run local:setup                 # from the repo root; re-run whenever your Wi-Fi IP changes
```

It keeps your other keys (MSG91, Maps, Sentry and so on) and saves each old file once as `.env.local.before-local-setup`. If the IP it picks is wrong, use `npm run local:setup -- --ip 192.168.x.x`. Use `-- --no-db` to skip the database step.

**Real content and images (optional):** the test data has no pictures or home-screen content. To copy production's catalogue and home content (categories, banners, tabs, tiles, festival and seasonal sections, FAQs, products, variants) into local:

```
SOURCE_DATABASE_URL='<glocr-main Session pooler URI>' npm run local:content
```

- The production connection is read-only, and the script refuses to write anywhere except a local database.
- Nothing personal is copied: no users, stores, addresses, orders or riders.
- Products are attached to the local test store. Images keep their production URLs, which are public.
- Get the URI from Supabase → glocr-main → **Connect** → Session pooler. Paste it only into your terminal, and never commit it.

Then, each in its own terminal:

| What | Command | Where it runs |
|---|---|---|
| Backend | `cd backend && pnpm dev` | `http://<LAN IP>:4000` |
| Worker (pushes, payouts, dispatch) | `cd backend && pnpm dev:worker` | — |
| Customer app | `cd apps/customer && npx expo start --dev-client` | phone, same Wi-Fi |
| Partner app | `cd apps/partner && npx expo start --dev-client` | phone, same Wi-Fi |
| Rider app | `cd apps/rider && npx expo start --dev-client` | phone, same Wi-Fi |
| Admin | `cd apps/admin && npm run dev` | `http://localhost:3000` |
| Supabase Studio | (started by the script) | `http://127.0.0.1:54323` |

- The phone apps need a **development build** installed once per app: `npx eas-cli build --profile development --platform android`. Expo Go can't load maps, Sentry or the other native modules.
- **Logging in:**
  - Test numbers `9100000001`, `9100000002` and `9100000003` with OTP `123456` work with no SMS.
  - Any real number gets a real SMS through MSG91, provided `MSG91_AUTH_KEY` and `MSG91_OTP_TEMPLATE_ID` are in `backend/.env.local` and the backend is running. Without them the backend prints the code in its terminal.
- Local test data is the fake Kaup zone with 2 stores and 20 products. Set your delivery location to Kaup, Udupi.
- `RAZORPAY_ENV=test` in `backend/.env.local`. Never put live Razorpay keys on a laptop.

### Staging database (once)

1. Supabase → `flikk-staging` → **Connect** → copy the **Session pooler** URI (it includes the password).
2. Apply migrations and test data:
   ```
   cd backend
   DATABASE_URL='<staging pooler URI>' pnpm db:seed
   ```
3. Supabase → `flikk-staging` → Authentication → Phone: enable phone sign-in and add test numbers, for example `919100000001` with OTP `123456`.
4. Storage: create the same public buckets as production (store-images, product-images, banners, etc.) if a migration didn't already create them.

### EAS preview environment (once)

On expo.dev, open each project → Environment variables → **preview**:
- `EXPO_PUBLIC_API_URL=https://<staging API domain>` (not available until a staging backend exists)
- `EXPO_PUBLIC_SUPABASE_URL=https://qgbuvydwcgjthwqxqylk.supabase.co`
- No payment secrets or gateway environment are configured in the app; use the server-returned Razorpay key and environment.
- `GOOGLE_MAPS_API_KEY` (the same key is fine)

Account-wide (Global) variables apply to every environment you tick, so make sure the **preview** values point at staging and not production.

## How every change flows

1. **Branch from `main`** and build it locally against local Supabase. Write the migration if the schema changes.
2. **Test on a phone** against your local backend: log in, browse, add to cart, order (COD and test-mode online); the store accepts and packs it; a rider gets the offer, picks up and delivers; admin sees the order, payout and earnings.
3. **Open a PR.** CI runs backend, SQL, app and admin checks. Don't merge on red.
4. **Apply new migrations to production before merging** code that needs them:
   1. Back up: Supabase → glocr-main → Database → Backups. Confirm a recent backup exists, or take a `pg_dump` first.
   2. Then:
      ```
      DATABASE_URL='<prod URI>' CONFIRM_PRODUCTION=xzaldrqsrvwmxntgrvgc node scripts/db-migrate.mjs --production
      ```
   The deploy stops before touching the server if `ops.applied_migrations` is missing any file this release ships (`backend/scripts/check-applied-migrations.mjs`, needs migration `20261227092000`). Apply with `db-migrate.mjs` so the ledger gets the row; a file run by hand in the SQL editor needs its ledger row added.
5. **Merge into `main`.** If backend paths changed, the **Backend → Lightsail** workflow deploys after CI passes. Watch the run and the API and worker logs for 10 minutes.
6. **Mobile release:** EAS production build → Play internal testing → closed testing → production with a staged rollout (20% → 50% → 100%).

### Production's migration ledger (one time)

Production got migrations 001–112 before this ledger existed. Record them once, without running them, before using `db-migrate` there:

```
DATABASE_URL='<prod URI>' CONFIRM_PRODUCTION=xzaldrqsrvwmxntgrvgc \
  node scripts/db-migrate.mjs --production --baseline-through 112_app_config_and_hours.sql
```

After that, `--status` lists exactly what production is missing (113 onward).

## How login OTP SMS works

The backend owns the login code (`backend/src/auth/loginOtp.ts`):

1. `POST /auth/otp/request` makes a 6-digit code and sends it through MSG91 with the DLT-approved template (`src/lib/msg91.ts`, the same call `pnpm sms:test` makes). It keeps only a hash, valid for 10 minutes and 5 wrong tries. A correct code is used up only once the session exists, so a failed sign-in can be retried with the same code.
2. `POST /auth/otp/verify` checks the code. Then it asks Supabase for a normal session: it finds or creates the confirmed auth user that holds the phone, gives it a private login address (`login+91XXXXXXXXXX@gloceries.com`, never mailed) and a one-time random password, and signs in with them. An admin account with its own email is never touched; that number gets a clear error instead.

Supabase sends no SMS and needs no SMS provider, test OTPs or Send SMS hook. The path is the same locally and in production, and a laptop backend works against local or hosted Supabase alike.

- **Backend variables:** `MSG91_AUTH_KEY` and `MSG91_OTP_TEMPLATE_ID` (or `MSG91_SMS_TEMPLATE_ID`), in `backend/.env.local` on a laptop and in the server's environment in production.
- **Supabase settings:** none needed. Sign-in uses Email + password, which is on by default; if Email is switched off it falls back to Phone. Phone sign-in and the Send SMS hook can stay off.
- **Test numbers:** set `LOGIN_TEST_OTPS` in the production server's environment for the Google Play reviewer, e.g. `919100000001=123456`. Supabase's own test numbers no longer apply. Test numbers never send an SMS, so the reviewer login keeps working even if MSG91 is down.
- **Where failures show up:** in the backend log, as `Login OTP SMS failed` with MSG91's reason. The app only shows "We couldn't send a code".
- **Check MSG91 on its own:** `cd backend && pnpm sms:test 98XXXXXXXX` sends one real OTP and prints the code it should contain.
- **Codes are stored hashed in Postgres** (`login_otps`), so either API replica can check a code and a deploy does not lose it.

## Rules to keep in mind

**Database**
- The database gets its migration **before** the code that needs it: local first, then production.
- Never edit an applied migration. Write a new one; the ledger refuses edited files.
- Never run hand-written SQL in the production dashboard. If it matters, it's a migration file in a PR.
- Migrations add things: new columns get defaults, and nothing is dropped or renamed in the same release that stops using it. Remove old columns a release later, so the old app version keeps working.
- Back up before every production migration.

**Code and releases**
- `main` is always what production runs. No direct pushes, only PRs with green CI.
- Old app versions stay installed for weeks. The backend must keep answering requests the previous app version makes, so add new fields and don't change what old ones mean.
- A Play Store release can't be undone, only replaced. Use staged rollout and watch crash reports before going to 100%.
- Deploy in the morning, not at night, and not before a festival rush.

**Secrets**
- Secrets live only in the server environment, GitHub Actions secrets, Vercel variables, EAS secrets, Supabase and local `.env.local` files. They never go in Git, chat, screenshots or `EXPO_PUBLIC_*` variables. Anything `EXPO_PUBLIC_` is readable by anyone who downloads the app.
- If a secret is ever pasted somewhere public, rotate it the same day.
- Staging and production use different keys: Razorpay test vs live keys, and a different Supabase service key.

**Money and data**
- Test payments only with Razorpay test mode until go-live. After go-live, do a real ₹1 order end to end after every payments change.
- Payouts are manual: reconcile Razorpay settlements against admin payouts every week.
- Production data never gets copied into local or staging. Customer phones and addresses stay in production only.

**Watching production**
- Check the API and worker logs on the server (errors, crashes) and Supabase logs after every deploy.
- Admin → Push outbox, Stuck checkouts and Refunds pages each morning.
- Keep the app's support phone, WhatsApp and email filled in (Admin → App settings).

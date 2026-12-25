# Welcome offer (Welcome Ladder)

New customers unlock one reward per order, in order. The starting steps are ₹50 off (min ₹199), ₹30 off (min ₹249) and free delivery (min ₹249). Admin can change, add (including a gift), reorder or remove any of them; nothing else in the code states these amounts except the defaults in `packages/welcome-delivery/config.cjs` and the migration.

It replaces the "first three free deliveries" offer (v1). The v1 settings, rows, history and database functions are kept.

## Rules

1. **Identity is the OTP-verified phone**, stored only as an HMAC (`welcome_mobile_hash`). Deleting and recreating an account, reinstalling or changing phone handset never restarts the ladder.
2. **Past delivered orders count one for one.** A customer with two delivered orders starts at step 3; with as many as there are steps, they are `not_eligible`. A multi-shop trip counts once.
3. **Strictly in order, one step per order.** Step N unlocks when step N-1 is delivered. An order that did not use the offer (below the minimum, or a coupon saved more) neither uses nor skips a step.
4. **Settlement.** Delivered: used forever. Cancelled or payment failed: released, same step. Failed delivery: follows `failedDeliveryPolicy`.
5. **Expiry** is computed in the database from timestamps. A step's deadline is fixed when it unlocks (`validDays`, never later than the end of the ladder). An expired step is skipped and the next one unlocks from that moment. The ladder ends `ladderValidDays` after sign-up. A step reserved by an order on its way does not expire. Editing the days in Admin affects only steps that unlock later; amounts and minimums apply at once.
6. **No codes and no stacking.** The quote compares the coupon with the current step and uses whichever takes more off the total. A tie goes to the coupon, so the step is kept. A gift is compared at its private cost (0 when no cost is set).
7. **Gloceries pays.** Money off goes through `discount_amount` with no promo code. Shop earnings come from item prices minus commission (`snapshot_order_money`), so the offer cannot reduce them. `tests/sql/welcome-ladder.sql` proves it on the full schema.
8. **Budget.** Reserved and used rewards count; released ones do not. A gift counts only if Admin entered its cost. When the next reward does not fit, it is not given.

A free-delivery step on an order that already has free delivery is applied with value 0 and is used, so the ladder can move on. Admin warns when a step can never be worth anything because of the free-delivery threshold.

## Device rule

The app sends `X-Welcome-Device: <random install ID>[.<Android ID>]` on checkout calls and when placing an order. Only HMACs are stored, linked to phone HMACs (`welcome_device_links`). It is a fraud signal, never identity:

- Same phone, new device: the ladder continues.
- A device that used a step for one phone cannot start a ladder for another: `device_used`. Admin can allow one customer, with a reason.
- Missing or malformed key (old app, storage error): allowed by phone alone, and the reservation is flagged `unverified_device`.

**Known limit:** a rooted or modified device can send any key, or none. There is no Play Integrity or App Attest check. The campaign budget is the backstop, so always set one. The extension point for attestation is `welcomeDeviceKey` in `service.ts`: verify a token there before trusting the key.

## Where things are

- Settings: `delivery_settings.welcome_ladder`, validated by `packages/welcome-delivery/config.cjs` and again by `save_welcome_ladder` (versioned, audited).
- State: `welcome_ladder` (one row per phone), `welcome_ladder_steps`, `welcome_device_links`, and reservations in `welcome_delivery_redemptions`. RLS on, service role only.
- Quote: `policy.ts` prices the step inside the signed quote. `create_checkout_attempt` re-checks everything under one row lock and reserves the step in the same transaction as the order, so two devices cannot both use it. A mismatch returns `409 QUOTE_CHANGED`.
- The reward is copied to `orders.welcome_reward` / `trips.welcome_reward` for receipts, the shop and the rider. For a gift on a multi-shop trip, only the first shop's order carries it.
- `GET /checkout/welcome-offer`, `POST /checkout/welcome-offer/seen-completion`: signed-in customer. `GET /public/welcome-offer`: steps and amounts only, cached.
- `GET /checkout/welcome-delivery` answers `inactive` for old app versions. `/app-config` turns off their fixed "3 gifts" card once the rollout switch is on.
- Admin: Settings → Delivery → Welcome offer (`/api/welcome-delivery`). Customer lookup is a POST, so phone numbers stay out of URLs; the answer is masked.

## Rollout order

1. Apply `20261223120000_welcome_ladder.sql` (creates the offer switched off). This must come **before** the backend deploy: the new backend reads `orders.welcome_reward`. The old backend keeps working on the new schema.
2. Deploy the backend, Admin, website, partner and rider apps, then the customer app.
3. Set `WELCOME_DELIVERY_ENABLED=true` on the backend and `WELCOME_DELIVERY_ACTIVATION_READY=true` in Admin.
4. Make sure shops have the gift items in stock. Set a budget, then turn the offer on in Admin.

To stop it at once, switch it off in Admin. Orders already placed keep their reward.

## Tests

```sh
node backend/scripts/test-welcome-delivery.mjs   # disposable PostgreSQL: races, expiry, devices, lifecycle
pnpm --dir backend exec vitest run src/welcome-delivery src/lib/checkoutQuoteService.test.ts
```

The first command creates and removes its own Unix-socket PostgreSQL 17 cluster. It never reads dotenv or a hosted database. `tests/sql/welcome-ladder.sql` runs in CI on the complete schema.

# History: the first-three-deliveries offer (v1)

## v1 verification

Run from repository root:

```sh
node backend/scripts/test-welcome-delivery.mjs
```

This creates a Unix-socket-only disposable PostgreSQL cluster, uses synthetic customers, checks real transaction races and permissions, then stops and removes the cluster. It never reads dotenv or uses a hosted database. On macOS it uses the installed PostgreSQL 17 server binaries; set up equivalent server binaries on other hosts.

The isolated fixture stubs the existing inner order RPC; it proves reservation/transaction behaviour, not the entire production migration chain or payment provider. Full fresh-migration and lifecycle regression suites are required as well.

Backend Vitest covers waiver maths, conditions, rollout failures, Admin validation/auth and the existing quote/order route behaviour. Customer Jest covers visibility/copy, account epoch isolation and the cart action.

### Delivery-only verification (3 December 2026)

- 7 targeted Backend/Admin/quote suites: 80 tests passed; Customer welcome/bill display: 2 suites, 11 tests passed.
- Backend build, Admin typecheck and targeted Backend/Admin lint passed.
- Disposable PostgreSQL suite passed: delivery-only subsidy, handling charged at the current configured rate, stale fee rejection, first-three phone race/retries, normal fourth checkout, Admin allowance edits and retained history/lifecycle permissions.
- Fresh disposable database: 220 canonical migrations applied; checksum registry verified.
- Updated Customer/Admin source synced to the existing local checkouts with concurrent-edit hash checks. No live migration, fee change or promotion activation.

### Earlier phone-only verification (superseded fee scope)

- Targeted backend/Admin/checkout/account/rider regression tests: 10 suites, 104 tests passed.
- Customer welcome banner and bill display: 2 suites, 11 tests passed.
- Backend build, Customer/Admin typechecks and targeted Backend/Admin lint passed.
- Disposable PostgreSQL migration/concurrency suite passed: three phone slots, equivalent phone formats, independent phones, last-slot race, retry, fourth paid checkout, pending paid slots, cancellations, partial trips, support corrections, historical/account recovery, paused-campaign paid usage, budgets and service-only permissions.
- Fresh disposable database: all 219 canonical migrations applied; checksum registry verified.
- Reviewed Customer/Admin source changes synced into the existing local running checkouts with concurrent-edit hash guards.
- No hosted migration, backend deployment, live fee change or campaign activation. No new signed mobile build or real payment/device end-to-end test was performed for this revision.

### Foundation verification record (before phone-only revision)

- Customer: 165 Jest suites, 738 tests passed.
- Focused backend/checkout/Admin/auth/deployment: 10 suites, 93 tests passed.
- Backend build, Customer typecheck, Admin typecheck and targeted lint passed.
- Isolated PostgreSQL: real concurrent allocation, idempotent retry, owner/expiry checks, reserve/consume/release, partial trips, historical/recreated accounts, support corrections, budgets and permissions passed.
- Full fresh schema: 218 canonical migrations applied to disposable PostgreSQL; checksum registry verified.
- Full backend run initially reported sandbox listener errors, a native diagnostics test-fixture issue, a missing new runtime-package Docker copy, and the existing retired `home.newForYou.image1`–`image4` registry mismatch. The listener suites passed with localhost access; the auth fixture and Docker inclusion were fixed and their regression tests passed. The copy-key mismatch remains outside this feature and the full backend suite is not reported as green.
- No real provider attestation, reinstall recovery or signed iOS/Android release build was verified. No live migration, campaign activation or fee update was performed.


### Android Play Console setup (3 December 2026)

Configured in the existing Chrome Play Console session, for **Gloceries: Grocery & Wholesale** only:

- Package: `com.gloceries.customer`.
- Linked existing Cloud project: **Gloceries**.
- Cloud project ID: `gloceries-2249c`.
- Cloud project number: `744969650160` (public configuration, not a credential).
- Google Cloud API details also verified **Google Play Integrity API: Enabled** (`playintegrity.googleapis.com`) in this project.
- App licensing, Application integrity and Device integrity: **On** after linking.
- Device integrity's enabled default label: `MEETS_DEVICE_INTEGRITY`.
- The response editor has basic/strong device labels, recent device activity, device attributes, Play Protect and app-access-risk switches. **No Device Recall switch is offered for this app.**
- Optional response switches were left unchanged. No test-verdict overrides, new credentials, app releases or automatic-protection policy changes were created.
- iOS was left for a later task, as requested.

Device Recall requires Google beta eligibility/approval before its toggle appears. Linking a project or enabling ordinary Play Integrity does not itself grant Recall access or establish a persistent device identifier. See [Google's Device Recall documentation](https://developer.android.com/google/play/integrity/device-recall) and [setup guide](https://developer.android.com/google/play/integrity/setup).

Google's current beta eligibility includes active production integrations with both Play Integrity and Google Play Billing meeting minimum usage thresholds. Eligibility has not been established for this grocery app. The official [beta interest form](https://forms.gle/2d24B4gNyoVrqztG6) was opened for review; no application was submitted or eligibility claims made. Ordinary API enablement must not be treated as Recall approval.

This completes basic Play Console linkage only. The later device-protected rollout still needs native/server proofs and provider reconciliation. The current phone-only policy does not require Device Recall. Live fee settings and campaign activation were not changed.

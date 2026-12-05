# Welcome delivery offer

## Current rollout: verified phone only

The first three eligible orders per OTP-verified Indian mobile number waive **delivery only**. Handling is charged at the normal Admin-configured rate on every order. From the fourth order, the existing Admin delivery/handling rules apply. Existing completed deliveries count toward the three; this is not three additional rewards for an established customer. Cancelled orders release reserved rewards. Failed deliveries use the configured consume/restore policy. A multi-store checkout consumes one allowance, not one per shop.

Device verification is explicitly deferred at the user's request. Google beta approval, device proofs and iOS attestation are not prerequisites for this phone-only policy. It does not stop the same physical device claiming allowances through different verified phone numbers. The prepared device tables/session transport remain unused for later work; no fabricated device or session is created.

## Implementation map

- `delivery_settings.welcome_offer`: disabled by default, limit 3, identityMode `phone`, feeScope `delivery_only`, default minimum ₹0 and maximum distance 12 km. Existing fee values are untouched. The existing fee form owns normal delivery and handling charges.
- `20261203090000_welcome_delivery.sql`: original foundation. `20261203100000_welcome_phone_only.sql`: forward migration switching the policy to verified phones, allowing null device IDs, preserving usage and disabling activation pending rollout review. `20261203110000_welcome_delivery_only.sql` narrows the benefit to delivery alone, retains counters, invalidates earlier quotes, and leaves activation disabled. Previous migration identities/checksums are retained.
- Checkout quote: server calculates normal fees, waives the actual delivery charge and signs its delivery-only subsidy with the quote. Comparison/MRP prices never enter the subsidy budget. Coupons, rider tips, commission and item pricing retain their normal paths. A naturally free delivery receives no further welcome waiver and does not reserve a reward; normal handling remains payable.
- `create_checkout_attempt`: atomically checks the phone allowance, config and delivery subsidy budget, creates the order/trip and reserves one reward. Concurrent attempts cannot overspend the last slot. Idempotent retries replay the original checkout. Eligibility changes require a fresh `409 QUOTE_CHANGED` bill review.
- Phone identity: derived from the authenticated customer's stored phone, normalized to the Indian country code and privately HMACed in PostgreSQL. A request cannot supply another phone or a local counter.
- History: seeded once from delivered single orders and distinct trips with delivered children; active unpromoted orders provisionally occupy slots. A private paid-delivery ledger counts later nonpromotional deliveries, even while a campaign is paused. Before account deletion, historical usage is captured before order FKs are cleared. Account recreation, logout and reinstall do not reset retained phone history. History deleted before this rollout cannot be reconstructed.
- Terminal triggers: consume delivered rewards; release cancellations; keep pending payment/partial multi-store reservations until terminal. Support can restore a consumed reward with an audit reason; pending orders must be cancelled through the normal order flow.
- Admin → Settings → Delivery: phone-only welcome controls, reasons/audit, metrics and history. Optional ₹27 delivery/₹6 handling preparation still fills the existing form for separate review/save. It does not change rider pay.
- Customer: cached authenticated eligibility, compact “3 free deliveries · Handling applies” cart text, a FREE delivery row and the normal handling row with original comparisons where applicable. Normal paid shopping works when the campaign is disabled or its migration is absent.

## Activation and deployment

Code/migrations are prepared and tested locally; no live migration, fee change or offer activation has been performed.

Apply the reviewed migrations, deploy the updated backend, then set `WELCOME_DELIVERY_ENABLED=true` and Admin `WELCOME_DELIVERY_ACTIVATION_READY=true` after verifying the phone-only path. Finally enable the offer in Admin with a change reason. The database config must have `identityMode: phone` and `feeScope: delivery_only`; an older device-only schema cannot advertise or grant this new waiver. Keep deployment gates closed until the hosted schema and backend match. No Google credentials or new native modules are required for the phone-only path.

The future device rollout needs its own explicit policy version, real native proof verification, supported history recovery, provider reconciliation and release-device tests. Existing phone usage must be retained when adding device protection.

## API and review notes

- Authenticated `GET /checkout/welcome-delivery`: no-store, status/remaining/version/identityMode/feeScope; no phone hashes or device keys.
- Optional legacy `X-Welcome-Device` transport does not affect phone eligibility. No public endpoint mints device sessions.
- Admin `GET/PATCH/POST /api/welcome-delivery`: existing session guard, 50-row compound cursors, customer/device history filters, audited optimistic updates and consumed-reward corrections. Phone-only rows display “Phone only”.
- New redemptions and subsidy budgets include actual waived delivery only. Historical subsidy records are preserved unchanged. Original comparison fees never enter the budget. Re-enabling or editing the campaign never resets the lifetime phone allowance.
- Retained phone hashes/history remain personal data for retention purposes. Phone reassignment and policy retention require operator review.

## Verification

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

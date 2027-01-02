# Razorpay payments

New customer payments use Razorpay Orders and native React Native Checkout.
The apps never receive the API secret or webhook secret. Cash on delivery,
quotes, multi-shop orders, order status, rider earnings and merchant accounting
continue to use the existing commerce backend.

## Module boundaries

- `src/payments/razorpayClient.ts`: bounded server REST calls and HMAC checks.
- `src/payments/recovery.ts`: ownership, durable checkout sessions, provider
  order creation/recovery and server-side payment reconciliation.
- `src/payments/verifyPayment.ts`: optional signed SDK result followed by a
  provider read; a client callback alone never marks an order paid.
- `src/payments/webhook.ts`: original-body HMAC verification and reconciliation.
- `src/payments/refundPayment.ts`, `orderRefunds.ts`, `tripRefunds.ts`: durable,
  idempotent refunds and safe recovery after process failures.
- `migrations/20261013105118_razorpay_provider_checkout.sql`: append-only
  provider cutover, service-only claims and settlement/refund safeguards.

## Payment flow

1. Backend validates the quote, eligibility, stock and checkout attempt and
   reserves inventory transactionally. All payment amounts come from this bill.
2. `POST /payments/create-order` accepts an owned order/trip target, claims its
   payment session and creates one Razorpay order in INR/paise. Concurrent
   retries reuse the stored order. If the create response was lost, recover by
   deterministic receipt; never blindly create another provider order.
3. App opens Razorpay's native Checkout with the public `keyId`, the exact
   `providerOrderId` and server `amountPaise`. Razorpay handles UPI app intent,
   netbanking, cards and other account-enabled payment methods.
4. SDK success sends order ID, payment ID and signature to `/payments/verify`.
   The backend checks the signature against its stored order ID, re-reads the
   provider payment and requires captured status, the same order, amount and
   currency. An authorised payment is not treated as captured.
5. Transactional settlement commits payment/order state once. Verified repeated
   SDK callbacks, webhooks and recovery reads are idempotent.
6. A killed/backgrounded app restores its persisted checkout and asks the
   backend for status. Countdown uses an absolute reservation deadline, not a
   timer paused by switching to a UPI app. A failed/cancelled SDK interaction
   still reconciles the backend before another attempt or COD conversion.
7. Razorpay orders cannot be terminated like the previous provider. Reservation
   expiry is local. A later captured payment must be recognised and refunded
   through durable refund intent; it must not resurrect released stock or COD.

The previous `/payments/upi/intent` and `/payments/upi/collect` server charge
paths are unavailable. Do not manufacture `upi://pay` URLs, substitute app
schemes, or assume S2S enablement changes native Standard Checkout APIs. Exact
UPI app choice is made in Razorpay's secure native UI. Account enablement is
necessary but is not evidence of a successful device integration.

## Required private configuration

Set the same account credentials on **both Railway Flikk API and worker**:

```dotenv
RAZORPAY_KEY_ID=                 # rzp_test_... or rzp_live_...
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=         # separate secret, configured on the webhook
RAZORPAY_ENV=test                # test | live, must match key prefix
```

Missing credentials disable new online checkout. COD can remain available.
`ONLINE_PAYMENTS_DISABLED=true` and the admin checkout switch independently
block new online attempts; reconciliation of already-started payments must
continue when keys are configured. Do not place secrets in `EXPO_PUBLIC_*`,
admin browser variables, logs, source control or tickets.

Configure automatic capture in Razorpay and an HTTPS webhook:
`POST https://<api-domain>/payments/webhook`. Subscribe to the event names
handled by `webhook.ts`, including payment captured/failed, order paid and
refund status events. Verify the signature with the webhook secret over the
unmodified raw request body. Razorpay does not use the previous provider's
base64 signature/timestamp headers. Provider retries and out-of-order events
must be safe; events alone cannot override a contradictory provider payment.

## Existing payments and historical schema

Never delete or rewrite migrations 103/106 or existing financial records to
make a source search empty. Existing Cashfree rows retain their real provider
and identifiers. They cannot be refunded using Razorpay credentials. Such
refunds are surfaced as `manual_required`, with the original provider/payment
reference preserved for operator review. Never pay manually while an old
provider refund could still be pending; reconcile its dashboard first.

Old Cashfree webhooks/checkout payloads are no longer accepted by the new
runtime. Reconcile old pending captures/refunds before cutover, retain the
previous account for historical review and follow the release checklist.
Rider/store payouts are an internal ledger/manual payout workflow; replacing
the checkout gateway does not silently move these to RazorpayX or change bank
beneficiaries.

## Verification and deployment

See [RAZORPAY_RELEASE.md](RAZORPAY_RELEASE.md). Unit tests use fake credentials
and mocked provider APIs; SQL tests use a disposable local database. They do
not charge, capture, refund or change the live merchant account.

Official references:
- https://github.com/razorpay/react-native-razorpay
- https://razorpay.com/docs/webhooks/validate-test/
- https://razorpay.com/docs/payments/payment-gateway/react-native-integration/standard/
- https://razorpay.com/docs/api/refunds/normal/

## Refund approval (migration 20261229100000)

A refund job for a cancelled or failed order is sent only after an admin
approves it (admin Refunds page, `approve_refund`, audited). The worker's claim
functions enforce this; the payment code is unchanged. Money captured for a
checkout that had already closed or was switched to cash on delivery is still
refunded without approval. A trip refund whose amount grows (another shop
removed, then a full cancel) needs approval again. Approving a failed-trip
refund amount counts as approval. There is no reject action.

## Trip refunds in rounds (migration 20261226100000)

`trip_refunds` is one row per trip. Removing a meat shop refunds its share
first (`decline_paise`); a later full cancel raises `target_paise` on the same
row. The worker then sends only the remainder under the next `round`'s request
key, with amount and round frozen together before the provider call. A row is
never marked completed while `refunded_paise < target_paise`. If an admin paid
an earlier part by hand (`manual:` reference), the rest stays manual too.
Admin shows the amount still to send and passes it to
`mark_order_refund_manual`, which refuses if that amount has changed since.

## Admin payments report (migration 20261225100000)

The reconciliation job also stores each captured payment's method, Razorpay
fee (GST included), GST, refunded total and capture time in
`payment_capture_inbox`. No card, UPI ID or contact data is kept.

- Admin `/payments` reads `admin_payment_overview`, `admin_customer_payments`
  and `admin_payment_transactions` (service role only). All sums are in SQL.
- "Expected from Razorpay" = captured − refunded − fee, over payments whose fee
  is known. It is not proof of a bank deposit; settlements are not matched yet.
- "Sync now" (`request_payment_sync`) only marks the job due. The worker
  (`src/workers/index.ts`) must be running with Razorpay keys.
- The job looks back 72 hours, so older payments show "fee not synced".

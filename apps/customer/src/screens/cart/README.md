# Cart payment and order placement

`payment/useCartPayment.ts` owns cart/address checks, server order creation and
payment flow. `CartCheckoutFooter` pins the compact address pill above payment.
Without a method, its full-width #F81947 action opens Choose how to pay. Once a
method is selected, Pay with / Change stays at the left and Place order with
the matched server total stays at the right. Only that Cart confirmation starts
checkout, retaining all quote, availability, address and single-tap guards.

`../payment-method/PaymentMethodScreen.tsx` returns a serializable selection to
the existing Cart route without creating an order or emitting an auto-pay intent.
Netbanking still requires a bank; wallets still collect their required contact.
Profile preferences and existing-payment recovery keep their separate flows.

On entering the cart, installed UPI apps and the account's payment preference
load independently. Manual selection takes priority over a late preference
response. A remembered app that is no longer installed is not selected;
customers choose another method. Preference errors do not block selection.
Android installed UPI app rows use Razorpay S2S intent. The authenticated
backend `/payments/upi-intent` endpoint derives ownership, amount and contact
from persisted data, atomically claims the attempt, and creates or reuses one
provider payment. The app launches the exact provider URI with the selected
Android package through the native `UpiApps` module. It never rewrites payment
parameters. By default a real receipt email is collected before creating an
order; synthetic phone-login email addresses are rejected. For a merchant whose
S2S intent API has been verified to accept email omission, the backend can set
`RAZORPAY_UPI_EMAIL_OPTIONAL=true`. Its additive
`/payments/availability.upi_email_optional` capability lets Android and iOS cart
and recovered payments skip the email form. Android’s server intent and iOS’s
Custom UI SDK request omit the email field entirely. iOS also skips the saved
receipt-email lookup and uses only the real account phone. The switch defaults
off; missing capability fields retain legacy behavior. The selected iOS app
identifier still comes from Razorpay discovery. Contacts are stored privately
through `/payments/contact` only when the merchant requires them.

The Razorpay Checkout Features dashboard's Optional selection is visible in the
hosted checkout preview, but is not by itself evidence that S2S accepts omission.
Verify one merchant-approved pending live checkout and selected-app handoff
before enabling this switch for customers. Do not invent an email or interpret
an app activity result as captured payment.

Direct UPI requires Razorpay live keys, including on a local backend. Test-mode
mock payees are not valid bank UPI IDs. `/payments/availability.upi_intent`
advertises readiness and the server rejects test-mode intent requests before
creating provider orders or claims. Use the test checkout simulator for mock
payments. Never rewrite a provider payee to bypass Google Pay validation.

Cards, netbanking and other online options retain the official
`react-native-razorpay` Standard Checkout. Direct S2S UPI is Android-only;
other platforms show an explicit unsupported message. No provider secret is
bundled. Apply backend migrations `20261014061458` and `20261014093324` before
deploying this flow. The latter caches a short-lived verified resume decision;
launching still rechecks provider state on the server.

SDK callbacks are sent to `/payments/verify`; the backend checks signature,
ownership, captured state, currency and amount. A callback alone never clears
the cart or shows a successful receipt. Network errors and cancellation route
to reconciliation for the same saved order. Native checkout prevents automatic
foreground recovery from navigating underneath the SDK. Processing uses a
wall-clock deadline capped by reservation expiry; background time counts, and
returning to the foreground refreshes the countdown and status immediately.
Unmounting stops polling. The backend reservation is the authority, even when
mobile operating systems suspend JavaScript timers.

The backend's authenticated `/payments/preference` GET/PATCH endpoints store
only a method identifier in existing Supabase Auth user metadata. No schema
migration is needed. Existing customers without this metadata fall back to
their latest eligible order's COD/online method. PATCH checks ownership of
the order/trip and requires COD placement or a server-confirmed online
payment before saving. It does not authorize, charge or mark anything paid.

COD saves after order creation. Online payment saves only after server verification
or backend recovery confirms capture. Failed/cancelled payment attempts never update the preference.
The persistence call is best effort and does not delay the success screen.
No card details, UPI ID, payment credentials or app icons are stored remotely.

An immediate ref lock prevents repeated Place order taps while React updates
the loading state. `quote/useCheckoutQuote.ts` loads the server bill; every
payable display uses it, including additional-shop pickups. Bill visibility is independent of availability: `CartBillPreview` keeps a matching quote visible during errors/closed shops, or shows a clearly labelled display-only estimate from cached cart prices and actual cached fee settings. Missing fee settings show “To be confirmed”, never invented charges. Estimates never enter the payment flow. Order creation
requires a signed quote and a fresh server check. Price/pack/fee changes require
explicit confirmation. Quote errors disable ordering, with a retry action.
Receipts and payment processing use the saved order/trip total, tip included.
`components/RiderTipCard.tsx` sets the cart's `tipAmount`; the quote prices it
and the rider is paid all of it on delivery (migration 20261115090000). See
`backend/CHECKOUT_QUOTES.md` for the server contract and deployment dependency.

`quote/useCartAvailability.ts` checks every pack/shop against the selected saved
address. It refreshes while the cart is active and on return from background.
Unavailable cards show a status and Remove action, and ordering stays disabled.
`backend/CHECKOUT_ELIGIBILITY.md` documents the transactional stock lifecycle.

## Durable checkout recovery

Order/trip creation requires an account-scoped persisted attempt ID. Retries reuse that ID only after an uncertain outcome (network/timeout/5xx); a definitive rejection (out of stock, price/promo changed) or a changed cart closes the attempt atomically on the backend and starts a fresh one (`payment/attemptPolicy.ts`). The old cart is never replayed. Unpaid checkouts can be cancelled or switched to cash on delivery from the recovered payment chooser (`POST /payments/abandon`). Recovery briefly reconciles backend state and opens the existing Choose how to pay screen; it does not show an extra saved-order page. Payment recovery is implemented in `features/checkout-recovery/`, using backend discovery and provider reconciliation rather than navigation snapshots. See `backend/CHECKOUT_RECOVERY.md` for migration/release requirements.

## Native rollout and device checks

App version/runtime `1.0.3` separates the new native gateway from existing
internal-test binaries. Build and install a new Android/iOS binary (EAS
prebuild/autolinking); this change cannot be delivered as an OTA update and
Expo Go cannot execute native checkout. The public environment no longer
selects a gateway mode: the backend key determines test/live mode.

Before releasing: use Razorpay test credentials and test success, decline,
cancel, expired reservation, network loss, app background/return, app kill
and relaunch, repeated checkout taps, and multi-shop recovery. For live rollout,
verify backend webhook configuration and key environment, then perform a
controlled merchant-approved device transaction. No automated live charge is
part of this test suite. UPI installed apps, real bank redirects, native return
callbacks and SDK compatibility require physical Android/iOS builds.

`patches/react-native-razorpay+3.0.0.patch` adds the namespace required by
AGP 8 and removes the obsolete manifest package attribute. It also emits
launch errors when Android has no activity or cannot open checkout, and
handles a null payment error payload. The upstream wrapper otherwise leaves
those errors unresolved. Keep this narrow compatibility patch until an
upstream SDK version fixes the same cases; re-run native builds when upgrading.

## Netbanking bank selection

Netbanking opens `payment-method/components/NetbankingBankPicker.tsx` before
returning to the cart. `GET /payments/netbanking-banks` reads Razorpay `/methods`
using the public key ID only, with a short server cache and online-payment
availability checks. No static fallback bank list is offered. The picker
supports search, loading, retry, and empty states.

The selected `{ code, name }` is scoped to the current cart navigation; the
account preference remains the generic Netbanking method. Cart/recovery
recheck the bank list before starting payment and pass the selected code
to Standard Checkout's documented display block. Bank credentials are entered
only in Razorpay/bank checkout. Recovery continues using the existing saved
order and does not create a second order.

## Wallets

`WalletOptions` reads `/payments/wallets`. Only MobiKwik and Ola Money are
supported, and only when Razorpay explicitly flags them as enabled. Loading,
retry and unavailable states never introduce fallback providers. The backend
shares the short-lived public-key-only methods cache with Netbanking.
Cart and recovery recheck availability before payment and restrict Standard
Checkout to the selected wallet. Wallet authentication remains with Razorpay;
amounts, signatures and capture verification follow the existing server flow.
Pay Later has been removed; stale Pay Later preferences are rejected.

The wallet header opens an inline mobile-number form. Its blue Continue button
selects the wallet and prepares a contact for this checkout; it never claims
that an account is linked. The number stays in navigation state, is scoped to
the chosen wallet, and is not saved to the profile or payment preference.
Only an Indian mobile number is accepted. Cart and recovery validate it again
before order/payment creation. Standard Checkout receives it as `prefill.contact`;
wallet verification happens with the provider during payment. No app-owned OTP,
wallet balance, linking token or persistent linked-account state is invented.

## Credit and debit cards

Choosing Credit / Debit Card returns to Cart for explicit Place order
confirmation. Cart checks current address, quote and availability; closed-store
carts cannot start checkout. Profile selection saves a preference only. Card checkout uses
Razorpay Standard Checkout's cards-only display block, including when a saved
email is absent. Card number, expiry, CVV and issuer verification remain in
the native provider flow. Order amounts stay server-owned; signatures/capture
are verified on the server before a receipt is shown. Recovery uses the same
card-only configuration against the existing saved order.

The optional-email capability was verified against the live Android S2S path.
The iOS implementation now honors the same switch, but its native Custom UI
SDK acceptance and external-app cancellation/return must still be verified on
the replacement TestFlight build; Android success does not establish that result.

### Cart pricing versus permission to order

The backend quote display path prices existing packs without requiring an open store/platform, stock availability or order-schema readiness. Order confirmation independently re-runs strict eligibility and stock checks, then the database checks again at commit. Invalid/deleted packs or an unreachable server can still prevent a current quote; the local display estimate keeps Bill details visible. Availability errors retain their retry action and block payment. No failed availability check is treated as eligible.

`CheckoutScrollLayout` keeps the expanded ETA artwork inside the cart scroller and reveals a compact Checkout / delivery / savings header after scrolling. Opacity and translation run on the UI thread. Only the visible header accepts taps or accessibility focus; both receive the same matched quote and category-aware ETA. The payment footer stays outside the scroller.


Delivery preference cards reuse the existing tip amount and owned-address APIs.
Tips are optional and included in the server quote. The explicit saved-tip
checkbox stores only a customer-scoped local suggestion, which is never applied
automatically to a future order. Custom tips accept whole rupees from 0 to 500.

Delivery instruction drafts preserve existing address instructions. Saving uses
`updateAddress`; failures keep the draft and offer retry or discard. Checkout is
blocked while instruction edits are unsaved or saving. Recipient Change opens
the existing address form. Saved address instructions continue into the order's
existing delivery-address snapshot; no separate UI-only delivery promise is used.

## Layout

Flat 16-radius cards on light grey (`cartStyles.ts`). The header is a plain "Checkout" bar; the server-bill saving
(`components/SavingsStrip.tsx`) sits under it and under the order summary. The delivery time is a line in the
"Your order" card. `CheckoutEtaBadge` and `CheckoutSavingsPill` are no longer used by the cart.

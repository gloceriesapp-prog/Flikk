# Web ordering

The marketing website now opens `/shop`, `/checkout` and `/orders`. It shares the customer backend's catalogue, OTP account, saved addresses, signed quotes, eligibility rules, checkout attempts, payments, order/trip records and partner notification pipeline. No additional order database or parallel payment ledger is introduced.

## Structure

- `features/commerce/product`: `model.ts` (price, stock and required-choice rules, the only copy), the one `ProductTile`, `QuantityControl` and the `/product/[id]` page.
- `features/commerce/catalogue`: delivery pin, paged product query, category groups, `/shop` and `/categories`.
- `features/commerce/cart` and `nav`: cart lines, floating cart bar, phone tab bar. `common`: empty/error/loading, offline and phone title bar.
- `features/commerce/checkout`: `useCheckout.ts` (checkout state and actions; `Checkout.tsx` is only the screen), persistent attempts, tab coordination, provider loader and payment recovery.
- `features/commerce/shop.css` and `tokens.css`: storefront styles and colour tokens.
- `features/commerce/server/policy.ts`: gateway endpoint/method allowlist.
- `app/api/commerce/[...path]/route.ts`: server-only gateway with customer cookies, origin checks, bounded JSON, timeout and session refresh.
- `backend/src/customer-experience/productBrowse.ts`: location-scoped catalogue pagination and product deep links.

## Configuration and deployment

Set `COMMERCE_API_URL` on the Next server, or use the existing `NEXT_PUBLIC_API_URL`. This is the backend's public origin, not an API credential. Production requires HTTPS. Session cookies are HttpOnly, same-site and Secure in production. Access and refresh tokens never enter response JSON or browser storage. Homepage shelves now use the same live, location-scoped customer API as the shop, so a paused or retired local Supabase configuration cannot silently hide homepage products.

The gateway prefers the new catalogue route, and falls back on a 404 to the existing deployed catalogue/category feeds. This supports local web testing against the hosted customer API before new backend routes are deployed. The fallback paginates through the deployed category directory and preserves each category cursor; regional search remains available across the catalogue. No new database migration is needed for web ordering; the existing customer checkout migrations and production configuration must already be current. Prior payment-compliance rollout requirements remain separate and are not closed by this feature.

The backend remains authoritative for payment-method switches, stock, hours, address ownership, coupons, minimum order, welcome delivery/handling fees and settlement. Web orders reach the same Partner queues after valid COD or captured-payment verification. Never create a second web-only Partner integration.

OTP and payment admission still run on the backend. The gateway does not trust browser-supplied forwarding headers. Backend IP quotas therefore include the web gateway's egress address: configure a separately authenticated, trusted proxy deployment before increasing web traffic; never blindly forward X-Forwarded-For or disable rate limits.

Session refresh coalesces within each Next process. For a multi-replica deployment, verify the identity provider's refresh-token reuse interval and simultaneous refresh behaviour across replicas; a shared session/refresh coordinator may be needed. Browser checkout tab locks do not replace backend transactional payment/idempotency guards.

## Checkout behaviour

1. Location-scoped browsing and native search/category pagination. Marketing products open a scoped product/pack selector.
2. Chicken requires a cut size; flavours and serving temperature require selection when offered. Stock and prices are checked again at checkout.
3. OTP signs in to the existing customer account. New-account name/age onboarding is reused.
4. An owned saved address or a new address with real coordinates is required. Failed location lookup never invents a destination.
5. The bill comes from the backend; fees, coupon savings and payment-method availability follow Admin settings. A quote is bound to its current cart, address and promotion. Changes require review before payment.
6. A persisted attempt is stored before order creation. Web Locks coordinate attempt allocation and payment windows across tabs. A timeout or reload recovers the same attempt. Unresolved attempts can be closed through the backend's fenced close endpoint, not discarded locally.
7. Single-store carts create orders; multi-store carts create trips. Valid COD is confirmed by the server response. Online checkout passes the server's provider order and paise amount to Razorpay Standard Checkout. Its callback goes to `/payments/verify`; browser success alone never confirms an order.
8. Pending/cancelled provider UI enters recovery. The backend reconciles before allowing payment to resume or an unpaid checkout to cancel. Late capture/refund rules remain on the backend.
9. Completion subtracts only the purchased quantities; products added while checkout was open are retained. Order status polls every 15 seconds while the page is visible. Payment recovery polls every 10 seconds while visible.

Online checkout requires the browser Web Locks API and a secure context. Older browsers can browse and recover payments but cannot initiate an unsafe parallel checkout. Use a current supported browser.

## Verification

- Web gateway/cart regression tests: `backend/node_modules/.bin/tsx --tsconfig apps/landing/tsconfig.json --test apps/landing/tests/commerce.test.ts` from repository root.
- Backend regressions cover scoped catalogue/cursors plus existing checkout and payment guards.
- Browser fixtures: run `node apps/landing/scripts/test-commerce-browser.mjs` from the repository root with the local site on port 3030. It drives the online, recovery and COD scenarios through Playwright CLI. All API/provider requests are intercepted; it never sends a real OTP, creates a real order or charges a card.
- Screenshots are in `output/playwright/web-*.png` locally. Additional recovery and COD fixture checks were run, including reload without duplicate creation.
- Production build and TypeScript/lint checks are required before deployment. Actual provider end-to-end checks must use Razorpay TEST mode only. No live payment was made during implementation.

Razorpay reference: https://github.com/razorpay/markdown-docs/blob/master/payments/payment-gateway/web-integration/standard.md

## Current local website

Port 3030 uses `COMMERCE_API_URL=https://api.gloceries.com`, a public origin configured only in the local website environment. The website and gateway run locally; product, OTP and order data come from the existing live service. Port 4000 and production database credentials on the laptop are not required. Orders submitted by a signed-in user affect the live service; automated live checks stop at sign-in and do not send OTPs or place orders.

## Shared commerce header and login

Home, legal and shopping pages share `header/CommerceHeader.tsx` and `header/header.css`. The header displays a delivery estimate only after coverage is confirmed and a real Admin estimate is available. Search opens the regional shop; My Cart always opens the existing checkout and updates its quantity from the shared cart.

`auth/WebSessionProvider.tsx` coordinates header account state. Login reuses the OTP/name/age form in a native modal dialog, with invalid-code feedback and a 60-second resend cooldown. Same-tab events and a non-sensitive revision synchronize login/logout across pages and tabs. Session generations prevent an old response restoring a signed-out account; no tokens are added to browser storage. Account-menu navigation supports keyboard arrows and Escape.

The browser test runner now includes `tests/browser/header.mjs`: desktop/mobile sizing, OTP error/retry, cooldown, onboarding, search, cart count, account menu and sign-out, using fixtures only.

## Cart and payment

`/cart` (`CartView.tsx`) holds items, address, coupon and the server bill; "Proceed to Pay" opens `/payment`
(`payment/`). `/checkout` redirects to `/cart`. Only the chosen address id and coupon code carry over
(`checkout/choices.ts`); `/payment` prices the order again.

## Razorpay on the web

UPI apps, netbanking and wallets are paid from our own page with Razorpay Custom Checkout (`razorpay.js`):
one tap holds the order, a second opens the bank or app, because browsers only allow that from a tap. Cards use
Razorpay's window limited to cards, so card numbers never touch this site. `checkout/razorpayOptions.ts` checks
the server session first. Only the server marks an order paid (verify, webhook or recovery). UPI apps are listed
only on phones, from what Razorpay detects; real apps need live keys. Online payment shows only when the backend
has all three Razorpay keys and the admin switch is on (`backend/PAYMENTS.md`).

## Laptop cart panel

From 768px up, cart links open `cart/CartDrawer.tsx` over the page (items, server
estimate, sign-in, address), then go to `/payment`. Phones keep the `/cart` page.

## UPI QR (laptop)

The UPI row opens "Scan QR to pay". The code is drawn on our page from the link
Razorpay sends (`payment.upi.qr`); Razorpay's window is not shown. Razorpay must
enable "UPI QR non-redirection flow" for the account, otherwise the row says why
no code was created. Never build a `upi://` link ourselves.
`NEXT_PUBLIC_RAZORPAY_QR_WINDOW=1` falls back to Razorpay's own window.
With test keys (`sandbox` and `rzp_test_`) Generate QR shows a labelled, unpayable
code with buttons that pay through `success@razorpay` / `failure@razorpay`. No
window opens and the server verifies the result as usual.

## Website security settings

- Set the same `WEB_PROXY_SECRET` (32+ random characters) on the website and the
  backend. Without it every website visitor shares one rate limit.
- `next.config.ts` sends the anti-framing and related headers.

`NEXT_PUBLIC_RAZORPAY_INLINE_QR=1` draws the code on the payment page instead
(Razorpay's non-redirect flow). Set it only after Razorpay enables that feature
for the account; without it, generating a code fails. Test it with
`INLINE_QR=1 node scripts/test-commerce-browser.mjs` against a server that has
the setting.

In Razorpay test mode a QR payment can succeed on its own, without a scan.

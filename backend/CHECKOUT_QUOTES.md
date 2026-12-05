# Checkout pricing contract

POST /checkout/quote requires an authenticated customer and `{ items, address_id?, promo_code? }`. A saved address is required for order confirmation; display pricing may be read before one is selected.
Items contain actual `product_id`, optional `variant_id`, quantity, and optional
expected unit price. The quote returns current database pack prices and MRP,
pack labels, quantities, store count, item total, base delivery fee, additional
shop pickup fee, combined delivery fee, handling fee, coupon discount and total.
The ₹15 fee applies once per additional shop. Existing free-delivery eligibility
waives the whole delivery fee, including pickups; handling remains payable.

Handling uses the final combined delivery fee: `free_delivery_handling_fee`
when delivery is zero, otherwise `handling_fee`. The conditional-handling
migration seeds ₹9 and ₹6.70 respectively. Admin → Settings → Checkout fees
edits both rates. Welcome waivers reprice handling before signing the quote;
only delivery is counted against the allowance. Older rows without the new
column retain the single handling fee. Historical orders and successful
idempotent attempts retain their stored bills.

Rollout order: deploy the compatible backend first, then apply
`20261204090000_conditional_handling_fee.sql`, then refresh Admin and the cart.
The migration requires the existing delivery-only welcome guard and changes
its commit-time validation to the free-delivery handling rate. Do not apply it
against an older backend that still submits the normal handling rate.

The shared service calculates quotes and both single-shop and multi-shop order
creation. A five-minute HMAC token binds the customer to the exact bill, coupon
and canonical product lines. All instances use the configured backend service
key with a dedicated signing domain; secrets never enter the quote response.
No quote table or process-local quote cache is needed. Eligibility and inventory protection require migrations 062 and 063. A changed fee,
quantity, product price, pack or coupon invalidates the quote, even when the
final total happens to stay equal. This is a short-lived consent snapshot,
not an inventory reservation or a guarantee that an unavailable pack can ship.

POST /orders and POST /trips now require `quote_token`. They reload current
catalogue/settings/promo state, compare the signed snapshot before creating an
order, and never trust submitted totals. `QUOTE_CHANGED` (409) requires reviewing
and confirming a new quote. The migration 062 trigger separately locks and
validates pack prices and availability during insertion; a concurrent product
edit aborts creation atomically. Order/trip totals and order-item snapshots feed
existing payment intents, receipts and historical order summaries.

Deploy migrations 062 and 063, then this backend and the matching
customer build together. Older customer builds cannot order without a quote.
Migrations 062 and 063 remain pending approval in the current workspace; its readiness
guard intentionally blocks placement until snapshots and transactional eligibility are available. Display pricing remains readable.
See CHECKOUT_ELIGIBILITY.md for the stock and eligibility contract.

Customer query keys include the account session, cart packs/quantities and
coupon. Quotes refresh on focus, cart/coupon changes and every minute while
active. A failed quote has no fallback payable amount; ordering is disabled
until a quote succeeds. Place order fetches a fresh quote and asks for explicit
confirmation if saved cart prices/pack sizes differ or the displayed bill changed.
Cancelling creates no order and starts no payment. A changed cart, address or
payment selection while waiting cancels that attempt. Server changes after
confirmation return 409; customers review and submit again.

The cart bill, payment button and payment-method amount display consume quotes.
After creation, payment-processing/receipt amounts use the saved server total,
and receipt products use the selected pack details from the confirmed quote.
Razorpay/UPI intent creation already reads the saved order/trip total server-side.
Rider tips (migration 20261115090000): the customer picks a whole-rupee tip
(`tip_amount`, 0-500) on the cart. The quote adds it after the coupon
(`bill.tipAmount`, inside `bill.total`) and signs it with the rest of the bill;
order/trip creation re-quotes with the same tip and stores it in
`orders.tip_amount` / `trips.tip_amount`. Payment, refunds and cash on delivery
read the total, so they include it. On a delivered order or trip the rider
earning adds the whole tip (`rider_earnings.tip_amount`); a failed delivery pays
no tip. Admin money summary keeps tips out of rider pay (`riderTips`).

Validation: `npm test` and `npx tsc --noEmit` in backend; customer TypeScript and
focused lint. Quote tests cover extra shops, two variants at one shop, free
shipping, decimal prices, stale/tampered/expired/customer-bound tokens, fee,
price, pack and coupon changes, pack presentation and the API request body.

## Bill visibility when ordering is unavailable

Quote display uses `loadCheckoutPricingSnapshot` and `loadCheckoutDisplayItems`: current catalogue prices and address-based fees are readable even while shops/platform are closed or items are out of stock. No service-zone availability check or order-schema readiness check is needed just to view prices. Structural invalidity (deleted pack/flavour), invalid price or owned-address failure still rejects pricing.

`confirmCheckoutQuote` continues through the strict checkout snapshot before order creation: full availability, stock, pack and preorder checks plus signed-quote confirmation. The display path does not grant permission to order or reserve stock. Database transaction checks remain unchanged.

The app retains the matching bill during availability failures; if a current quote is unavailable it shows an explicitly estimated bill from cached prices/settings (or unconfirmed fee labels). This estimate has no payment token and never sets the charged total. The updated backend display path requires deployment; the client fallback works with older backends too.

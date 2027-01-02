# Architecture — Gloceries

One Express backend serves five clients. Supabase provides Postgres, phone-OTP auth and storage. Keep this file short and true; update it in the same PR as the change it describes.

```
Customer app (Expo) ──┐
Partner app (Expo)  ──┤
Rider app (Expo)    ──┼─→ backend (Express monolith, role-scoped routes) ─→ Supabase Postgres / Auth / Storage
Admin (Next.js)     ──┤        │  (admin also reads Supabase with the service role, server-side only)
Website (Next.js)   ──┘        ├─→ Razorpay (customer payments, webhook /payments/webhook)
                               ├─→ MSG91 called by the backend (login OTP, codes hashed in Postgres)
                               └─→ Push / WhatsApp notifications
```

Roles (`users.role`): `customer`, `store_owner` (partner), `rider`, `admin`. Every route checks auth + role (`backend/src/middleware/auth.ts`). Every admin API handler calls `requireAdmin()` (eslint-enforced in `apps/admin`).

## Order lifecycle

1. **Browse** — catalogue, stores, home sections (server-driven content).
2. **Quote** — `POST /checkout/quote`: the server prices the cart (items, delivery, handling, promo, welcome offer, tip). `backend/src/lib/checkoutQuote*.ts`, `backend/CHECKOUT_QUOTES.md`.
3. **Checkout attempt** — `create_checkout_attempt` (DB function) atomically creates the order(s) and reserves any offer. Idempotent. `backend/src/lib/checkoutAttempts.ts`.
4. **Payment** — Razorpay order → app checkout → verify + webhook. `backend/src/payments/`, `backend/PAYMENTS.md`.
5. **Shop** — partner app accepts and packs. For meat or fish the shop gives a ready time (15/25/35 min) on accept.
6. **Dispatch** — on `packed`, `backend/src/lib/riderDispatch.ts` offers the order to online riders in widening rings (3 → 5 → 8 km); first atomic accept wins; admin can assign manually. Meat and fish orders wait until every shop has accepted and the meat is within `delivery_settings.dispatch_lead_minutes` of ready (`meat_dispatch_due`); the meat shop is the last pickup.
7. **Delivery** — `out_for_delivery` → `delivered` (or `failed` / `cancelled`). The rider app saves a slid step and resends it until answered (`apps/rider/src/features/pending/`), so a repeated pickup, delivery or failure from the same rider returns the order unchanged, and a server fault on these must be a 5xx, never a 4xx (the app drops the step on a 4xx). Refunds: `backend/src/payments/orderRefunds.ts`, `tripRefunds.ts`; a cancelled or failed order's refund waits for admin approval (`approve_refund`, `backend/PAYMENTS.md`).
8. **Money out** — shop and rider payouts are recorded in admin (`backend/PAYOUTS.md`).

Order `status`: `placed → packed → out_for_delivery → delivered`, plus `cancelled`, `failed` (check the latest migration before relying on this list).

**Trips:** one cart can span several shops. Each shop gets its own `orders` row; they share a `trip_id`, one payment and one delivery fee. The rider does one multi-stop pickup. (`backend/src/lib/trips.ts`, `routes/trips.ts`.)

**Removed meat shop:** if the meat or fish shop rejects or never answers while another shop is live, only its order is cancelled (`decline_meat_trip_leg`). `trips.removed_amount` records what came off the bill (never more than was paid for items; fees and tip stay); online it is refunded, in cash it is not collected. Any other shop cancelling still cancels the whole trip. What counts as meat: `packages/product-options/meatDelivery.cjs` and its SQL twin `is_meat_delivery_product`.

## Existing systems — extend, never duplicate

| Feature | Where it lives | Notes |
|---|---|---|
| Checkout quote / pricing | `backend/src/lib/checkoutQuote.ts`, `checkoutQuoteService.ts`, `pricing.ts`, `deliveryFees.ts`, `customerPrice.ts` | The only place money is calculated |
| Checkout attempts | `backend/src/lib/checkoutAttempts.ts` + DB function `create_checkout_attempt` | Atomic, idempotent |
| Payments (Razorpay) | `backend/src/payments/` | `PAYMENTS.md`, `RAZORPAY_RELEASE.md` |
| Payment reports (who paid, fees, Razorpay sync) | admin `/payments`, SQL `admin_payment_*` | `backend/PAYMENTS.md`; don't sum money in the browser |
| Refunds | `backend/src/payments/orderRefunds.ts`, `tripRefunds.ts` | Approval: admin Refunds page, migration `20261229100000` |
| Commission / payouts | `backend/src/lib/commission.ts`, `backend/src/payouts/`, `earningsBreakdown.ts` | `PAYOUTS.md` |
| Welcome offer (first orders) | `backend/src/welcome-delivery/`, `packages/welcome-delivery/`, customer `src/features/welcome-delivery/` | Phone-based; README in the backend folder |
| Promo codes | `backend/src/lib/promos.ts`, `backend/src/routes/promos.ts` | One redemption per code per customer |
| Promotions (campaigns) | `backend/src/promotions/`, `packages/promotions/` | |
| Referrals (customer invites) | `backend/src/routes/referrals.ts` | Tracking only, no reward |
| Affiliate links | `backend/src/lib/affiliates.ts`, `routes/affiliates.ts`, admin `affiliates/`, landing `/r/[code]` | Marketing; admin-only UI |
| Add product form and product save | `packages/product-form/` | One form and one server save for admin and `apps/catalogue`; admin paths re-export it. Editor saves are always pending (`editorPolicy`). No `node_modules` of its own: each app maps libraries in `tsconfig.json` and `next.config.ts` |
| Bulk product upload | `apps/catalogue` `/bulk` (`src/lib/csv.ts`, `bulk.ts`, `bulkRun.ts`), DB function `create_bulk_product` | CSV or JSON + photo folder (1–5 photos); MRP only (it is the selling price); missing stock = 7 and marked; category follows sub-category; saved pending; re-upload adds nothing. Shared JSON reader `packages/product-form/src/lib/productJson.ts`, also admin's Paste JSON |
| Product approval | admin Approvals → Products (`ProductApprovalGrid`, `api/approvals/products/bulk`), DB function `review_product` | One database check for single and bulk; who/when/why in `product_reviews`, default-stock marks in `product_stock_defaults` (migration `20261230180000`) |
| Repeat products | Approvals → Compare (`ComparePanel`), DB `similar_products`, `decide_product_photo`, trigger `products_refuse_repeat` | Same name once per shop; other shops may sell it (migration `20261231100000`) |
| Login / OTP | `backend/src/auth/loginOtp.ts`, `routes/auth.ts` | `AUTH_TRACKING.md` |
| Rider dispatch | `backend/src/lib/riderDispatch.ts` | |
| Server-driven app content | `backend/src/routes/appConfig.ts`, `homeSections.ts`, `homeTabs.ts`, `packages/home-content/` | Prefer config over hard-coding |
| Card rows on Home and category tabs (wide banners, tall cards) | `packages/home-content/slidingBanners.js`, admin `sliding-banners/` (wide) and `category-cards/` (tall), customer `screens/home/sliding-banners/` | Stored in `app_content.copy`; tall rows use `home.cardRows.`. A tall row with `frame` gets a two-colour ring; the one on All shows below the welcome banner |
| Sliding campaign cards under the category tabs (header takes the card's colour) | packages/home-content/campaignCards.js, admin campaign-cards/ (on the Welcome block page), customer screens/home/campaign-cards/ | shown instead of welcome gifts / festive panel |
| Welcome block style switch and deal grid (1 tall + 4 cards) | packages/home-content/dealGrid.js, admin deal-grid/ (on the Welcome block page), customer screens/home/deal-grid/, GET /browse/selection | tall card prices come from the server |
| Header colours, text colour and animated sky per quick category | packages/home-content/tabHeaderColors.js, admin category-header-colors/, customer screens/home/header-sky/ | app_content.copy, no migration |
| Quick category page builder (block order, hide, card and spotlight blocks) | `packages/home-content/pageLayout.js`, admin `home-content/` + `page-builder/`, `GET/PUT /api/page-layout`, customer `screens/home/sliding-banners/useSlidingBanners.tsx` | Product sections stay in `home_content`; order is `home.pageOrder.<tabId>` in `app_content.copy`. Extend this, don't add another per-tab editor |
| App Home block order and switches | `packages/home-content/homeBlocks.js`, admin `home-map/` (What's on Home), customer `screens/home/sections/AllTabSections.tsx` | The one order rule for the "All" tab; a block is hidden only when its `home_sections` row is off |
| Website home layout | `packages/home-content/webHome.js`, admin `website-home/`, backend `GET /app-config/web-home`, landing `components/home/` | Sections and order for laptop and phone; stored in `app_content.web_home` |
| Product photo upscale (optional) | `packages/server-media/upscaleImage.cjs`, `workers/upscale-server`, admin `/api/upload/improve` | Off unless ticked and `UPSCALE_URL` is set; see `backend/MEDIA_STORAGE.md` |
| Notifications | `backend/src/notifications/` | `CUSTOMER_NOTIFICATIONS.md` |
| Customer experience (cart reminders, care, ratings…) | `backend/src/customer-experience/` | `CUSTOMER_EXPERIENCE.md` |
| Rate limiting / admission | `backend/src/security/`, `customer-experience/authBudget.ts` | |
| Order safety (races, claims) | DB functions + `backend/ORDER_SAFETY.md`, SQL tests in `backend/tests/sql/` | |
| Customer API client | `apps/customer/src/api/client.ts` | All app requests go through it |

Missing a row? Add it in your PR.

## Data rules

- Migrations: `backend/migrations/` (timestamp names) + `manifest.json` checksums. CI rebuilds the full schema from them.
- RLS on every table. Server-only tables have no client access at all.
- `order_items` stores the price at order time; never recompute an old order from current prices.
- Admin reads/writes with the service role on the server only (`apps/admin/src/lib/supabase/admin.ts`).

## Where to read more

`backend/*.md` holds a focused note per subsystem (checkout, payments, payouts, order safety, security…). Read the relevant one before changing that subsystem.

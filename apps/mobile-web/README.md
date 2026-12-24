# mobile-web

Mobile-first Gloceries storefront for phone browsers (Chrome/Safari). Standalone Next.js app; does not touch the Expo apps or `apps/landing`.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:3040 — open on a phone on the same Wi-Fi, or DevTools device mode
pnpm test       # pricing + search logic (node:test)
pnpm typecheck && pnpm lint && pnpm build
```

## Data (live, same as the customer app)

All catalogue data comes from the customer API (`GLOCERIES_API_URL`, default `https://api.gloceries.com`), fetched on the server and cached 60 s:

| What | Endpoint | Same as app |
|---|---|---|
| Home sections (order, titles, banner, band colour, layout) | `GET /home/sections` | `useHomeSections` |
| Products per section for the customer's pin | `GET /browse/home-picks?category_sources=1&lat&lng` | `useHomePicks` |
| Categories + images | `GET /categories` | Categories tab |
| Category products (paged) | `GET /browse/category?category=<id>&lat&lng` | category page |
| Search | `GET /browse/search?q&lat&lng` via `/api/search` | search |
| Fees + ETA | `GET /delivery-settings` | checkout estimate |
| Coverage | `GET /stores/serviceability` | location gate |

Product rows are mapped by `src/lib/products.ts`, a port of the app's `mapApiProduct` (default variant, pack label, stock rules). The delivery pin is stored in the `gl_pin` cookie so the server can scope every request.

## Screens

| Route | What it does |
|---|---|
| `/` | Location sheet, ETA header, tab chips (All + admin Home tabs from `/home/content`), admin Home sections, category grid |
| `/?tab=<key>` | One Home tab: its product sections filled from the 5 nearest shops' `/stores/:id/home-preview` stock |
| `/search`, `/categories`, `/categories/[id]`, `/deals` | Search, categories, category products, deals |
| `/cart` | One line per product + choice (pack, flavour, chicken cut, serving), bill estimate |
| `/login` → `/welcome` | SMS code sign-in, then name/email setup for new customers (`/auth/customer-onboarding`) |
| `/checkout` | Address, coupon (validated by the quote), live quote, place order/trip, pay (COD, Razorpay, UPI link/QR) |
| `/orders`, `/orders/[id]` | Orders (trips grouped), 4-stage tracking polled every 15 s, cancel (before pickup), late-order cancel & refund |
| `/account`, `/account/addresses` | Account; saved addresses: add, edit, make default, delete |

Products with several packs, flavours, a chicken cut or a serving choice open an options sheet on "+".

## Structure

```
src/
  app/            routes + api/search proxy
  components/     layout/ home/ product/ cart/ search/ location/
  lib/            api.ts (server only), products.ts, pricing.ts, pin.ts + tests
  store/          cart.ts (snapshot lines), pin.ts, persisted.ts
```

## Limits

- Bill on the cart is an estimate; the backend quote decides at checkout.
- `GLOCERIES_API_URL` defaults to production: set it to a local/staging API before testing orders.
- Tracking is status-only (no rider map). Home tabs show only admin "products" sections (no hero/brand/store renderers).
- Not built: reorder, wishlist, referral, support/refunds, pre-order slots, Deal Zone.

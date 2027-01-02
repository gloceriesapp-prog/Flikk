# Deal grid

One tall card that goes through hand-picked products, beside four small cards, on a coloured block that
joins the header. Chosen in admin → Welcome block → "Show under the categories". Stored in
`app_content.copy` (`home.welcomeBlock.style`, `home.dealGrid.*`), rules in
`packages/home-content/dealGrid.js`.

Prices and MRP come from `GET /browse/selection?ids=` (backend, max 8), never from admin text. Until that
route is deployed the tall card shows its title only.

| File | What it does |
|---|---|
| `DealGrid.tsx` | Banner, tall card and the four small cards |
| `TallDealCard.tsx`, `DealTile.tsx` | The two card kinds |
| `useDealProducts.ts`, `useDealGrid.ts` | Data |
| `BlockArt.tsx`, `CardShine.tsx` | Sun rays, curved bottom edge, card shading |
| `useTicker.ts` | The change timer (stops off screen and with reduce motion) |
| `dealLayout.ts` | Sizes for the screen width |

Header colour and pinning under the categories are shared with `../campaign-cards/`.

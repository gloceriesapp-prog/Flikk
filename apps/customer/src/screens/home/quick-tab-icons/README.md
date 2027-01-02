# Quick tab icons

All, Grocery, Fresh, Meat, Snacks and Sweets draw the owner's SVG glyphs (`categoryGlyphs.ts`, 2027-01-01): filled when selected, outline otherwise, in the header label colour. Admin artwork does not apply to those six in the tab strip; every other tab still uses it, as described below.

The strip uses one 44 × 44 dp square per icon on iOS and Android, five full tabs plus a half-tab preview per viewport, and 12 sp bold labels 4 dp below. Boxes have a 2 dp gap. Additional tabs scroll in slot-sized increments, clamped at the last half-slot to avoid blank trailing space; five or fewer tabs fill the viewport. One rounded selection box slides on the UI thread in 200ms (respecting Reduce Motion). The strip shares the header tint and its scroll-to-white transition. On a dark header the active box is white at 37% and inactive boxes white at 10% (80% and 25% on a light header), all with rounded top corners and flat bottoms; inactive labels sit at 85% opacity. Icons remain full colour. Admin artwork overrides and edge reveal remain intact; the active folder shape joins the white content surface with smooth bottom flares; underline indicators are removed.

Create every source as a transparent 512 × 512 PNG, with consistent lighting. From the repository root:

```sh
node scripts/quick-tab-icons.mjs /absolute/path/fresh.png /absolute/path/output/fresh
node --test scripts/quick-tab-icons.test.mjs
```

The exporter aligns alpha bounds to a shared bottom baseline and centres them inside an 84% area (8% transparent margin). It outputs a normalized PNG master and a 132 × 132 transparent WebP, quality 80 (76/72 only if needed). It rejects exports still over 10 KB; simplify those masters rather than degrading them further. Keep the master as the design source and use the `.132.webp` URL for the tab artwork. Do not replace large artwork reused by in-feed cards with the thumbnail. Light direction and artistic shadow quality require design review.

`QuickTabIcon` uses expo-image memory/disk caching, immediate rendering without per-selection fades, early decoding to the view size and a vector fallback on failed uploads. It does not fetch translations or catalogue data.

Cloudflare Image Transformations is optional: `EXPO_PUBLIC_QUICK_TAB_CDN_RESIZING=true` rewrites only unsigned raster URLs on `images.gloceries.com` to 132px WebP. It is disabled by default: on 2026-12-05 the proposed `/cdn-cgi/image/.../icons/village.png` route returned HTTP 404, while its source returned HTTP 200. Verify the zone route first. Already resized, signed, private and external URLs remain untouched. A failed transformed request falls back once to the original, then to a vector icon. Until CDN resizing is enabled or optimized artwork is uploaded, existing original URLs remain in use; fixed display dimensions alone do not reduce transferred bytes. Runtime quality 80 does not guarantee an arbitrary source is under 10 KB; the exporter enforces that budget.

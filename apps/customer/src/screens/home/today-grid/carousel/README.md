# Home bento carousel

`TodayGridView` keeps the uploaded Admin header disabled behind `BENTO_HEADER_ENABLED` for future reuse and passes the scheduled hero plus up to four other cards to this carousel. The Admin time schedule still determines eligibility and destination. A slot/card-list or window-width change remounts the carousel at the first panel.

- `BentoCarousel` owns snapping, adjacent previews and paging buttons.
- `useBentoCarousel` advances one panel every six seconds using native scrolling. It pauses while touching, viewing product details, away from Home, in the background, or with reduced motion enabled. All subscriptions and timers are cleaned up. The hero starts centred between a preceding and following card. Duplicate boundary panels let swiping and autoplay repeat continuously in either direction; the native offset is rebased without animation after reaching a duplicate.
- `BentoCarouselPanel` lazily loads the active and adjacent collections through the existing card-products endpoint. Cache keys include customer, location, slot and target. It renders at most three actual products in a compact panel. Loading shows placeholders; an empty or failed collection keeps its uploaded artwork and working destination button.
- `BentoProductRow` retains the common availability, selection and cart helpers. Required pack/cut/serving choices open the existing product detail sheet; unavailable items cannot be added. Prices and discount percentages come from actual product records.
- `carouselLayout` holds responsive measurements, timing and the five coordinated palettes.

This folder changes presentation only. It does not write Admin configuration, inventory or prices.

Temporary three-card presentation

`fresh-only/freshBentoGroups.ts` retains an optional `LIMITED_BENTO_ENABLED` switch (currently false). When enabled, Home shows
Vegetables, Seafood, and Fish & Meat using the same looping carousel and product
rows. These panels read actual nearby inventory through the published Fresh /
Non Veg selections. Vegetables excludes the fruit choice; Seafood uses catch and
prawns/crab shelves; Fish & Meat excludes egg and curry-side shelves. Empty stock
never substitutes unrelated products.

The original scheduled implementation is retained as `ScheduledTodayGridSection`.
The original scheduled implementation is currently active. Set
`LIMITED_BENTO_ENABLED` to true only when the temporary three-card view is wanted. No Admin schedule or content
was deleted or published. Controlled panels disable the old card-product fetches
and scheduled-card impression events; normal scheduled panels keep their existing
behaviour. Header/CTA taps resolve live destinations through `freshBentoDestination`:
Vegetables opens the existing Fresh page, Fish & Meat opens Meat, and Seafood
opens the configured Fish page (or the existing catch collection if no separate
Fish page is configured). Preview product lists are never serialized into these routes.

Current editorial presentation

`curated/curatedCards.ts` enables four fixed panels: Seafood & Fish,
Vegetables & Fruits, Snacks, and Cards & Games. The original scheduled grid
and its autoplay are on hold, preserved in `ScheduledTodayGridSection`.
Set `CURATED_BENTO_ENABLED` to false to restore that implementation. The
editorial rail loops manually in both directions with native snapping and no timer.
The four panels share one location-scoped cached catalogue query; crossing a
loop boundary does not create requests or replace loaded products with skeletons.
Seafood uses light rows, Snacks a tile mosaic, Produce light rows with the standard app plus control, and
Games a playing-card scene. All bottom actions use compact white pills. List panels
reuse real product prices and cart actions; poster panels use real catalogue
photos when available and decorative category illustrations otherwise.
No placeholder product or price is inserted into inventory or cart. Quick
Categories, the rest of Home and Admin configuration remain unchanged.

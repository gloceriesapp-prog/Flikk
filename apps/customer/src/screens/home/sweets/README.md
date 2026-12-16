# Sweets tab

`SweetsTabContent.tsx` retains the existing banner, category cards, coloured custom shelves and final brand footer. It supplies a shared real catalogue context to each virtualised section.

`catalogue/useSweetsCatalogue.ts` loads only **Indian Sweets** through the existing paginated store-catalogue API. It reuses nearby stores, cancellation and React Query caching; shelves do not fetch independently. Section image getters warm upcoming photos while scrolling. No database schema or API change is required.

`catalogue/shelves.ts` assigns imported products to counters and collections. The registry in `packages/parivar-catalogue` preserves identity through Admin name edits. The full category grid can also show newly added Indian Sweets products. Empty inventory never falls back to samples.

`catalogue/SweetsCatalogue.tsx` supplies actual names, images, prices, 1 kg labels and stock-aware cart actions to the existing custom cards. Standard grids use `ProductCard`. Appearance templates retain decorative settings; their former sample identities and prices are overridden before rendering. Fractional sample pack choices are not offered.

Import, price provenance, reviewed watermark cleanup, dry-run and resumable publication are documented in `scripts/parivar/README.md`. Photos are stored in R2 with database asset references. Backgrounds are preserved. Stock and prices remain editable in Admin inventory.

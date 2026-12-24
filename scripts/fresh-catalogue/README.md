# Fresh catalogue update

`packages/fresh-catalogue/catalogue.json` records the supplied 41 Vegetables and 25 Village Fresh items and their prices per selling unit. Laxmantala is intended for Exotic Fruits once it exists. Prices displayed in the app continue to come from the database.

The approved update matched and verified 61 existing products: 38 Vegetables and 23 Village Fresh. Six were explicitly left pending: Red Amaranth Leaves, Knol Khol, Pumpkin, Local Homegrown Lady Finger, Mango Ginger and Laxmantala. No substitute photos or stock were created for them.

`audit.mjs` reads existing records, `plan.mjs` resolves reviewed names/local aliases, and `apply.mjs` defaults to a read-only dry run. `--apply` checks the audited content revision, pack IDs, prices and stock before writing. It backs up the targeted records and journals successful writes under the system temporary folder. Partial failures require reviewing that journal before a new audit; do not blindly retry an old plan.

Products retain their IDs, photos, counted stock and pack IDs. The requested selling units use 1 kg or counted 1 pc variants, with explicit 1 bunch/1 box retail labels where appropriate. Original MRPs survive only when they apply to the same pack and remain valid. Existing Fruit sections and the brand footer are preserved. Duplicate aliases are excluded from the curated section selections; unrelated merchant listings are not deleted.

Runtime credentials must follow the supplied AGENTS.md rules. The local fallback was expressly approved only for this Fresh update. Never log credentials or include environment-file contents in reports.

Section presentation is separate from product cards: `packages/home-content/freshCatalogueBands.js` maps stable section IDs to green, aqua or village-roof heading treatments. These designs appear in Admin's category-tab section editor. No product-card sizing or cart interactions change.

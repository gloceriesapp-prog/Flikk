# Customer localization

English is the source language. Supported codes: `en`, `kn`, `tcy`, `hi`.
Tulu uses Kannada script. Language selection is local/offline first; signed-in
preferences synchronize to the account without changing product/cart identity.

Structure:
- `packages/localization`: pure shared contracts, bundled UI JSON and formatting.
- `store.ts`, `translate.ts`: reactive local preference and synchronous lookups.
- `content/`: bounded product/content translation batching, offline cache, source matching.
- `LanguagePopover.tsx`: the existing language picker, reused across the app.
- backend `src/localization`: preference and published content endpoints.
- Admin `features/localization`: source/export/import/edit/review/publish workflow.

All money, stock, IDs and checkout payloads remain canonical. Missing/stale
translations fall back to English. Tulu drafts require native review before
publication; generated text is not evidence of review. No runtime machine
translation API is called.

For coverage, content review, import format and rollout, see
`packages/localization/README.md`. English fallback does not imply a translation
has been completed or native-reviewed.

# Customer localization

The customer app offers **English and Kannada only** (`CUSTOMER_LOCALES` in
`store.ts`; a saved/remote `tcy` maps to `kn`, `hi` to `en`). Choosing Kannada
changes **product titles only** (`ContentText`/`useContentText`, entity
`product`, field `name`). All app copy, categories, Home sections and
descriptions stay English, and text keeps the caller's size and line height:
`LocalizedText` swaps only the font family, and only for strings that contain
Kannada script. Selection is local/offline first; signed-in preferences sync to
the account. The shared package/backend/admin still model all four codes.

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

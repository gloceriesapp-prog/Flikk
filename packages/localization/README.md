# Gloceries localization

## Runtime

English (`en`) is the source. Kannada (`kn`), Tulu in Kannada script (`tcy`)
and Hindi (`hi`) are supported preferences. Customer UI messages use bundled
JSON, synchronous lookup and English fallback. No machine-translation service
is called at runtime. IDs, prices, MRP, inventory, search rules and cart payloads
stay canonical. Fonts are bundled from Google Fonts under their included OFL
licenses; price numerals keep the app's Figtree face.

Customer modules are in `apps/customer/src/features/language`. The persisted
preference is local-first and synchronizes through authenticated account-owned
`/localization/preference` requests. Account epochs and selection revisions
protect against late responses. A locale change rerenders text without
remounting navigation or refetching product feeds. Published content is fetched
in batches of at most 100, with bounded memory, offline storage and retries.
Cached feed data is prefetched; cards do not own HTTP requests.

## Content and review

`locales/en.json` contains the message sources; `sources.json` lists extracted
source locations. `kn.json` and `hi.json` contain initial AI-assisted UI copy.
They are an initial catalogue, not a claim of complete human-reviewed coverage.
Missing entries always show current English. `drafts/tcy.json` is explicitly
unreviewed and is **not imported into the customer runtime**. The native Tulu
review checkbox is reset after editing. Publishing Tulu requires a reviewer
identity and explicit native review in both validation and database constraints.

Admin → Catalogue → Translations (`/translations`) supports UI, catalogue,
flavour, Home-content and notification translations, plus regional search terms.
Export all matching English sources or drafts, translate text with your chosen
AI tool, review, and import JSON. Keep stable IDs and `{placeholder}` tokens.
Imports accept at most 20,000 records and use atomic server batches of at most
200. A revision conflict aborts that batch; earlier completed batches are
reported. Text-only whitelists prevent changing money or inventory. Never mark
machine output as native reviewed. Review and publish translations in Admin.

12,000+ product translations are supported by indexed database records and
keyset-paged export, not by downloading the entire catalogue onto each phone.
Actual translated catalogue records must be supplied/imported; this change does
not invent translations for live products or mark them reviewed.

Search terms match across all locales. The owner-provided Bangude / ಬಂಗುಡೆ /
Mackerel equivalence is seeded. Published product names and approved synonyms
are indexed. Stale product names stop matching their old translated aliases.
Notifications use the saved account locale and exact source-matched translations,
with English fallback for untranslated announcements.

## Kannada product-name drafts

The customer app translates **product titles only** (English/Kannada). Drafts
for every live product name (413 on 2026-12-06) are in
`drafts/kn-product-names.json`, keyed by the exact English name. They are
**unreviewed**. To use them: Admin → Translations → entity `product`, locale
`kn` → Export; run `node packages/localization/fill-kn-drafts.cjs <export.json>
> import.json`; Import; have a Kannada reader review; Publish. Products added
later have no draft and keep showing English until translated.

## Rollout

1. Review and apply `20261203120000_customer_localization.sql` using the project's
   normal migration workflow. This repository change has not applied it live.
2. Deploy the backend and Admin together (Docker includes this package).
3. Import/review catalogue and Home-content translations in Admin. No live content
   is published automatically by the migration.
4. Build or update the customer app with the bundled dictionaries and font assets.
5. Verify on both iOS and Android: guest/onboarding/account switches, offline
   relaunch, repeated language switching, search, cart identity and push delivery.

Validation: backend Vitest localization/API/notification tests, customer Jest
language/picker/cache tests, `backend/scripts/test-localization.mjs` (disposable
local PostgreSQL only), and the fresh-migration chain. Run
`node packages/localization/audit.cjs` for honest bundled coverage and source /
placeholder checks. Native-language review and physical-device performance QA
remain separate release checks; passing unit tests is not evidence of either.

## English / Kannada

The customer app offers English and Kannada (old Tulu/Hindi choices map to
Kannada/English). First launch follows the phone's language.

- **App text**: `locales/kn.json` covers every key in `locales/en.json`
  (NEEDS NATIVE REVIEW: `review/kn-ui-review.csv`). `LocalizedText` and
  `Alert.alert` also translate plain strings that exactly match a known
  English message. Kannada script is fitted to each style's line height.
- **Catalogue names** (products, categories, stores, home tabs):
  `localization_translations`, `origin` machine|human. Filled by the free
  batch `scripts/translate-catalogue` (IndicTrans2 + indic-transliteration,
  brands kept English, dry-run CSV first) or by an admin (Admin → product →
  Kannada name & search aliases), which the batch never overwrites. No
  translation API runs at app runtime; missing names show English.
- **Search**: `search_normalize` + `localization_alias` (phrase, word by
  word, typo-tolerant) over `grocery-aliases.json`, product Kannada names and
  their Kanglish aliases. Ranking: exact > prefix > alias > trigram.
  Migration `20261209100000_bilingual_catalogue_search.sql`.

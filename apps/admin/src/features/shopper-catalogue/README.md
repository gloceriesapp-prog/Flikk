# Categories editor

Open Admin → Categories. The default view matches the shopper app: three main headings, eight category headings, and thirty-eight sidebar subcategories. Choose a main heading, then a category. Upload a square image or edit the name for each sidebar entry and click Save changes. Category artwork is also used by All. Empty groups such as Bread accept artwork before products are added.

Recommended sidebar artwork: 500 × 500 px with the subject centred, optionally transparent. The existing authenticated category-images upload pipeline stores public WebP assets in R2. Uploading prepares the draft; Save changes persists its reference. Resetting a custom image restores the automatic catalogue-image fallback.

The shared identity/classification model lives in packages/category-navigation/pages.cjs. Three-level display settings are flat, namespaced strings in app_content.copy via the authenticated /api/catalogue-navigation endpoint. Per-item revision-fenced writes merge only that item's changed settings, preserving legal/support copy and other content. No migration, new permissions, product refiling, stock change or commission change is required.

Saved display names never change stable category/group IDs or product classification. The customer backend reads the same shared model and saved overrides, and its existing config event clears the navigation response/settings cache. Customer category queries invalidate on that event. Existing R2 uploads, retry/error states and missing-image fallbacks remain in use.

Advanced product filing remains at /categories/filing for the existing accounting categories. Keep that inventory structure separate from shopper display headings. The Categories sidebar link always opens the eight-page hierarchy first.

Validation: TypeScript and focused lint passed. Shared settings tests cover renamed headings, images on empty groups, reset behaviour, unsafe URLs and preserving unrelated copy. API tests cover authentication, revision conflicts and isolated writes. A browser check verified the real hierarchy and live save, then restored the original Bread label. No supplied photos were uploaded during verification.

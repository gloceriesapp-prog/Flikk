# Requested 102-item catalogue

The reviewed request is recorded in `packages/kitchen-catalogue/catalogue.json`:
13 sections under Kitchen Staples, Fresh, and Snacks & Drinks. Existing confirmed
prices and packs may fill omissions. Never invent a price, stock count or photo.
₹1 legacy placeholder prices are not confirmation. Matching is exact against
reviewed aliases; fuzzy suggestions in `match.mjs` never authorize writes.

Admin Inventory includes a searchable inventory plus the requested catalogue
checklist. Missing images have an explicit Image pending badge. The checklist
keeps records with unknown prices/packs pending even before a valid product can
be created. Different brands and pack sizes require review. Same-store duplicate
Butter is hidden rather than destroyed, preserving order references.

1. Inject runtime Mumbai credentials using asm-exec, unless the user explicitly
   approves a runtime-only local exception for this task. Never print them.
2. `audit.mjs` reads the current database and saves a restricted report in `/private/tmp`.
3. `plan.mjs` builds an exact-match plan, defaulting missing photos to pending drafts.
4. Review the plan and take a backup before applying updates. Preserve product IDs,
   existing pack IDs and stock; new packs start at zero counted stock.
5. Apply migration `20261215090000_customer_catalogue_scope.sql` before enabling
   customer API filters. Publication uses `customer_visible`, separate from approval,
   price and inventory. SQL selectors filter before pagination. The scope is off
   by default; `set_customer_catalogue_scope` activates the explicitly selected IDs.
   Selected products need an image and positive price; uploading a photo later
   recalculates visibility. New unrelated products stay hidden while scope is active.
6. `set_customer_catalogue_scope(NULL)` restores the full catalogue without altering
   product approval, prices, inventory, taxonomy or orders. Price/category rollback
   uses the separate before-update backup. Historical orders and cart records are
   never deleted by catalogue publication.

The customer mode toggle remains unrendered; its implementation is retained.

## Applied result (15 December 2026)

The live audit covered 579 existing products. 39 requested entries resolved to
37 existing product records (Aashirvaad Atta and Amul Ghee share pack listings).
46 new, zero-stock product drafts await images; 17 incomplete entries remain in
the Admin pending-items catalogue. The redundant Butter product remains hidden.
The final database has 625 products, of which only the 37 selected, approved,
photographed existing products are customer-visible. All requested selling
prices, old pack IDs and old counted stock were read back and verified.

Both scope migrations were applied through the signed-in Mumbai Supabase SQL
Editor and recorded in ops.applied_migrations. The original scope RPC needed the
follow-up migration to comply with the existing database safe-update guard.
No product records were deleted. `set_customer_catalogue_scope(NULL)` restores
full product visibility; the Home backup restores old shelf enablement/order
and Grocery section configuration separately. The scope table does not store
credentials or customer data.

The ordinary local backend environment still targets the retired Seoul project.
Do not run migrations using that DATABASE_URL. The current development server
uses the approved runtime-only Admin Mumbai credentials through
`local-runtime.mjs server --approved-local-runtime`; no stored credential was
changed. Production needs the updated backend discovery filters deployed before
all legacy direct-product endpoints honor customer_visible. SQL search and
collection selectors already filter the active publication scope.

### Fresh and Non Veg correction

The grocery restriction supplements the existing Fresh and Non Veg catalogue.
The user explicitly requested keeping those departments as they were. The
preservation policy retains 113 existing listings across Non Veg and Fresh
(vegetables, village produce, fruit, herbs and seasonal produce). Both Eggs
listings returned to their original Non Veg placement. Their prices, packs and
stock were unchanged. Six original Home shelves were restored from the backup.
The combined selection now has 148 visible listings plus the existing 46 drafts
awaiting images. Other unrelated products remain hidden. The journal includes
preservedProductIds and preservedSections so a verification/publication retry
cannot silently re-hide them. Future imports preserve their original placement.

### Approved taxonomy restructure (latest state)

The later approved taxonomy supersedes the original placements above: three main
categories, fifteen exact category names, 131 photographed visible products and
46 image-pending drafts. Eggs belong to Dairy & Eggs; six regional breakfast
foods belong to Breakfast & Spreads. Fifteen fruits await their later launch and
two test listings await review. Do not rerun the older restore-fresh operation
against this newer structure.

All 29 General rows were removed after reference reassignment; 69 unused
categories were archived. There are 27 configured chip labels, nine currently
eligible under the eight-per-category/three-per-chip rule, and seven hidden
same-name storage assignments for categories without groups. Thirteen categories
currently have published products; empty destinations stay hidden. Approved
commissions use the fifteen exact category names. Prices, images, packs, stock,
store overrides and historical orders were preserved and verified.

See docs/catalogue/category-restructure-plan.md for the applied result. Run
`local-runtime.mjs taxonomy-verify --approved-local-runtime` for data checks and
`local-runtime.mjs taxonomy-smoke --approved-local-runtime` for local API checks
only while the existing runtime credential approval applies. The chip counts use
existing aggregate reads rather than a new RPC or permission changes.

### Follow-up corrections (latest)

The user’s detailed correction attachment expanded the selected food catalogue.
See `docs/catalogue/catalogue-corrections.md` for the applied counts and pending
review list. `cleanup-audit.mjs`, `cleanup-plan.mjs` and `cleanup-apply.mjs` are
the backed-up, preflight-checked data-only path used. Do not rerun the earlier
taxonomy apply/verify or restore-fresh operations against this newer state.
The three test records have history and were rejected/hidden, not destroyed.
Prices, units and stock were preserved; ambiguous details remain pending.

### Show all selected items (current user override)

The user requested showing every selected food item, including ₹1 and missing
photos, while retaining prices for later editing. `show-selected.mjs` published
340 products (50 at ₹1, 46 photo-pending). Tests and duplicate copies remain
rejected and hidden. Fruits and ambiguous pack/cut listings are now displayed
with their existing values. Active categories remain grouped under three main
sections, and only categories containing products become shopper destinations.

Migration 20261215130000 removes only the photo requirement from the existing
publication trigger for selected products; positive prices, selection scope and
normal approval guards still apply. Missing photos use the existing product-card
placeholder. No permissions, prices or stock changed. Chip counts include those
selected photo-pending listings. `show-selected-smoke.mjs` checks customer API
pagination, ₹1 items, photo-pending items, grouped sections and the Fruits chip.

### Eight shopper pages

The latest customer navigation groups the unchanged accounting categories into
eight pages. See `docs/catalogue/eight-shopper-pages.md` for the exact sidebars
and counts. No database reassignment or commission changes were needed. The
read-only `eight-pages-smoke.mjs` verifies every nonempty sidebar, cursor paging,
the full eight-page union and all selected products including ₹1 listings.
Admin continues filing inventory into the existing accounting categories; the
customer page/group is derived automatically, with existing Admin artwork.

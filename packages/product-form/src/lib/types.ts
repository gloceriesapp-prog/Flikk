// Mirrors specs/00-foundation/data-model.md — only the fields this
// dashboard's screens actually read, not the full backend row shape.

// 'failed' — the rider could not complete the drop after pickup (migration 052).
export type OrderStatus = 'placed' | 'packed' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'failed';

export interface Order {
  id: string;
  storeName: string;
  storeId: string;
  zone: string;
  placedAt: string;
  amount: number;
  status: OrderStatus;
  riderId: string | null;
  // Multi-store trip this order is one leg of (orders.trip_id), else null.
  tripId: string | null;
  // Minutes since placed with no forward progress — how the Home
  // snapshot's "needs attention" widget and Orders' own flag are computed,
  // not a separate field the backend sends.
  minutesSinceStatusChange: number;
  // Real column (orders.commission_amount) — what Gloceries actually earned
  // from this specific order, not an estimated rate applied after the
  // fact. 0 for a cancelled/non-delivered order (nothing earned yet).
  commissionAmount: number;
  orderNumber: string;
  paymentMethod: string | null;
  refundStatus: string | null;
  // orders.cancel_reason: cancel reason (cancelled) or delivery-failure code (failed).
  cancelReason: string | null;
  // orders.cancelled_by (migration 109): customer/store_owner/rider/admin/system.
  cancelledBy: string | null;
  customerName: string | null;
  customerPhone: string | null;
}

// GET /api/orders?paged=1 — one server-side page of the filtered list.
export interface OrderPage {
  orders: Order[];
  total: number;
  page: number;
  pageSize: number;
}

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

// A1 — a store or rider application awaiting founder approval. `kind`
// distinguishes the two since A1 is one tabbed screen, not two separate
// ones (specs/04-admin-dashboard/screens.md's own note on why). Mirrors
// apps/partner's StoreDraft shape for the store case (photoUrl/gstNumber
// included) — this is genuinely the same submission, viewed from the
// other side.
export interface Application {
  id: string;
  kind: 'store' | 'rider';
  name: string;
  category: string | null; // store only
  zone: string;
  submittedAt: string;
  status: ApplicationStatus;
  phone: string;
  // Store-only fields — undefined for rider applications.
  photoUrl?: string;
  // Private onboarding photos (storefront, owner), as admin decrypt-proxy
  // URLs. Only set where the page resolved them (approvals/[id]).
  storeDocPhotoUrl?: string;
  ownerPhotoUrl?: string;
  gstNumber?: string;
  district?: string;
  // Everything the partner Store Setup wizard collects (storeOnboarding.ts).
  // undefined = not submitted. PAN is the only document the wizard requires.
  storePhone?: string;
  addressLine?: string;
  manualAddress?: string;
  lat?: number;
  lng?: number;
  ownerName?: string;
  ownerEmail?: string;
  openTime?: string;
  closeTime?: string;
  fssaiNumber?: string;
  shopEstablishmentNumber?: string;
  panNumber?: string;
  udyamNumber?: string;
  // The reviewer's last rejection reason (draft.rejection_reason), shown
  // while the application is rejected or has been resubmitted.
  rejectionReason?: string;
  // Store: the applicant already owns a live store (re-application after
  // approval). Approving would create a duplicate, so it is refused.
  alreadyOwnsStore?: boolean;
  // Pharmacy category only — a stricter, separately regulated path (state
  // Drug Control authority, tied to a registered pharmacist), never
  // lumped in with general kirana document requirements.
  drugLicenseNumber?: string;
  // Rider-only fields — undefined for store applications (a rider's selfie
  // uses photoUrl above). aadhaarPhotoUrl/
  // dlPhotoUrl are short-lived SIGNED urls (rider-documents is a private
  // bucket, migrations/042_rider_onboarding.sql's own note) generated
  // fresh by GET /api/approvals/riders on every read, never stored as-is.
  // riderCode is the stable human ID ("GL078456"), assigned only once the
  // rider is approved (the real `riders` row) — undefined for pending drafts.
  riderCode?: string;
  dateOfBirth?: string;
  homeAddress?: string;
  aadhaarNumber?: string;
  aadhaarPhotoUrl?: string;
  dlNumber?: string;
  dlPhotoUrl?: string;
  vehicleType?: 'bicycle' | 'scooter' | 'motorcycle';
  vehicleNumber?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
}

// A3 — an active rider available for manual assignment. No suggested-rider
// algorithm, no auto-assign (specs/00-foundation/out-of-scope.md) — this
// list is just who's on shift right now.
export interface ActiveRider {
  photoUrl?: string | null;
  zoneId?: string | null;
  id: string;
  // riders.user_id — what orders.rider_id holds.
  userId: string;
  name: string;
  phone: string;
  activeOrders: number;
  zone: string;
  // Account-active bit (riders.is_active). NOT live presence — see `presence`
  // below. AssignRiderRow filters the assignable list on this, unchanged.
  isOnline: boolean;
  // The REAL live presence signal (riders.status), distinct from isOnline.
  presence: 'offline' | 'online' | 'on_delivery';
  // riders.last_location_update — the rider app's last position ping.
  lastSeenAt: string | null;
  // Online (or on a delivery) with a ping inside the dispatch freshness
  // window (3 min, migration 107) — the riders who can actually take a job now.
  liveNow: boolean;
  // riders.auto_online — rider opted into going online automatically during
  // their configured availability window.
  autoOnline: boolean;
  // Whether IST-now falls inside this rider's configured availability window
  // (computed server-side via isWithinSchedule). False when never configured.
  onScheduleNow: boolean;
  // Weekly availability (riders.availability), day 0=Sun..6=Sat, 'HH:MM' IST,
  // meaningful only when enabled. [] = never configured.
  availability: { day: number; enabled: boolean; start: string; end: string }[];
  // Admin suspension (riders.is_active=false via admin_set_rider_suspension).
  // Null while active. Optional so other ActiveRider producers stay valid.
  suspendedReason?: string | null;
  suspendedAt?: string | null;
  // Derived live status (app/api/riders): 'on_delivery' while the rider holds
  // a live trip, 'online' while online with a fresh heartbeat (location ping
  // inside the 3-minute dispatch window), else 'offline' — so a killed app
  // drops to Offline instead of showing Online forever. Optional so other
  // ActiveRider producers stay valid.
  liveStatus?: 'suspended' | 'on_delivery' | 'online' | 'offline';
  // Live trips (a multi-store trip counts once) currently assigned.
  activeTrips?: number;
  // Last reported position (riders.current_lat/lng), null before the first ping.
  lastLat?: number | null;
  lastLng?: number | null;
}

// One live trip (or single order) on the Trips & dispatch page
// (admin_dispatch_board, migration 113).
export interface DispatchBoardRow {
  scopeId: string;
  tripId: string | null;
  orderIds: string[];
  // A packed, unassigned leg to hand to the manual assign action (null when
  // nothing is waiting on a rider).
  assignOrderId: string | null;
  legs: number;
  statuses: string[];
  storeNames: string[];
  riderUserId: string | null;
  riderName: string | null;
  placedAt: string | null;
  total: number;
  // Current offer ring (km) and how many rings were offered so far.
  radiusKm: number | null;
  attempts: number;
  lastOfferAt: string | null;
  awaitingRider: boolean;
  // Every configured ring offered, window passed, still no rider.
  outOfOffers: boolean;
}

// Per-delivery rider earning (rider_earnings) on the Rider earnings page.
export type RiderEarningPaidStatus = 'paid' | 'in_payout' | 'unpaid';
export interface RiderEarningRow {
  id: string;
  riderUserId: string;
  riderName: string;
  orderId: string;
  tripId: string | null;
  baseAmount: number;
  extraStopAmount: number;
  amount: number;
  earnedAt: string | null;
  paidAt: string | null;
  status: RiderEarningPaidStatus;
}
export interface RiderEarningWeek {
  weekStart: string;
  deliveries: number;
  total: number;
  base: number;
  extra: number;
  paid: number;
  unpaid: number;
}

// One weekly payout row on the admin Payouts page — store (payouts) or rider
// (rider_payouts), one combined list. Founder pays manually and records the
// UTR (backend/PAYOUTS.md). Full account number is admin-only, never sent to
// partner/rider clients. Amounts are rupees as returned by Postgres numeric.
export type PayoutKind = 'store' | 'rider';
export type PayoutRowStatus = 'pending' | 'paid' | 'blocked' | 'failed';

export interface AdminPayoutRow {
  kind: PayoutKind;
  id: string;
  // stores.id for a store, users.id (= riders.user_id = rider_payouts.rider_id) for a rider.
  payeeId: string;
  payeeName: string;
  phone: string | null;
  method: 'upi' | 'bank' | null;
  upiId: string | null;
  accountNumber: string | null;
  ifsc: string | null;
  bankName: string | null;
  accountHolderName: string | null;
  hasProof: boolean;
  verification: 'unverified' | 'verified';
  verifiedName: string | null;
  netAmount: number;
  weekStart: string;
  weekEnd: string;
  status: PayoutRowStatus;
  utr: string | null;
  paymentMode: 'upi' | 'bank_transfer' | null;
  paidAt: string | null;
  paidBy: string | null;
  note: string | null;
}

// Store management — the live roster, separate from Application (which is
// only the pre-approval submission). A store graduates from Application to
// Store the moment it's approved.
export interface Store {
  manualAddress?: string;
  udyamNumber?: string;
  avgPrepMinutes?: number;
  id: string;
  name: string;
  category: string;
  zone: string;
  zoneId?: string;
  district: string;
  phone: string;
  openTime: string;
  closeTime: string;
  // Partner's temporary open/closed switch (stores.is_active).
  isActive: boolean;
  // Admin suspension (migration 110) — distinct from isActive; only admin
  // lifts it, and the store cannot reopen while it is set.
  adminSuspended?: boolean;
  suspendedReason?: string | null;
  suspendedAt?: string | null;
  ownerName: string;
  // No owner account yet: added by name, hidden from customers.
  setupPending?: boolean;
  joinedAt: string;
  // Real onboarding fields (AddStoreModal / storeValidation.ts) — same
  // document set Application already tracks pre-approval, now on the live
  // store record itself since a store is created here directly rather than
  // graduating through /approvals.
  addressLine: string;
  city: string;
  state: string;
  country: string;
  photoUrl?: string;
  fssaiNumber: string;
  shopEstablishmentNumber: string;
  panNumber: string;
  aadhaarLast4: string;
  bankName: string;
  bankAccountLast4: string;
  turnoverExceedsGstThreshold: boolean;
  gstNumber?: string;
  // Pharmacy category only.
  drugLicenseNumber?: string;
  // The store's own fixed map pin — customer app's "Shops Near You" sorts
  // by this (apps/customer/src/screens/home/nearby-stores/useNearbyStores.ts).
  // Undefined for any store approved before migrations/005_stores_lat_lng.sql
  // added these columns; StoreDetailForm is how a founder backfills one by
  // hand instead of hand-writing a SQL UPDATE.
  lat?: number;
  lng?: number;
  // Max delivery distance (km) from this store's pin — the cutoff GET
  // /stores/nearest and /serviceability compare haversine distance against.
  // Undefined = use backend's global DEFAULT_RADIUS_KM (12). Founder overrides
  // per store here (migration 048).
  deliveryRadiusKm?: number;
}

// Admin Add Store payload — see lib/storeValidation.ts.
export type { StoreWriteInput as NewStoreInput } from './storeValidation';

// A partner's store profile edit waiting for (or past) admin review
// (store_profile_change_requests, migration 114). changes/previous are keyed
// by stores column (name, category, district, address_line, manual_address,
// lat, lng, drug_license_number).
export interface StoreChangeRequest {
  id: string;
  storeId: string;
  storeName: string;
  changes: Record<string, unknown>;
  previous: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected' | 'superseded';
  reviewReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

// zones is first-class in the DB from day 1 (PRD Section 16) even though
// only one is active at launch — this type exists so the Zones screen can
// show the framework (a second zone slots in with zero schema change),
// not because multi-zone is in scope now (CLAUDE.md: single-zone only).
export interface Zone {
  id: string;
  name: string;
  isActive: boolean;
  storeCount: number;
  riderCount: number;
}

// "We want Gloceries here" — a demand signal collected from the customer app
// (a place a customer searches/enters that Gloceries doesn't cover yet, per
// this screen's own note on where the data comes from), not a zone
// itself. Purely informational for the founder deciding where a real
// second zone (still out of scope per CLAUDE.md) should eventually go —
// upvoting a place never activates it.
export interface ZoneRequest {
  id: string;
  placeName: string;
  district: string;
  upvotes: number;
  firstRequestedAt: string;
}

export interface RevenuePoint {
  label: string;
  commission: number;
  // The handling/platform fee charged to customers — real money Gloceries
  // keeps (never paid to a store or a rider), distinct from commission
  // (which comes from stores). app/api/revenue-trend's own note has the
  // full reasoning.
  platformFee: number;
}

export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

// Inventory — a cross-store catalog view for the founder ("what do stores
// actually stock, and are any of them running low"), editable from admin
// only (name/image/price/stock) — not a POS sync (CLAUDE.md: real-time
// inventory sync with store POS is explicitly out of scope until MVP
// validates). stockStatus is store-reported, not live-polled.
export interface Product {
  createdAt?: string;
  /** Write-only image style intent from Edit product; not a stored column. */
  imageStyle?: 'none' | 'standard';
  quickTabKey?: string;
  id: string;
  name: string;
  category: string;
  storeName: string;
  storeId: string;
  price: number;
  unit: string;
  stockStatus: StockStatus;
  // A real uploaded photo (Add/EditProductModal -> ProductImageUpload ->
  // Supabase Storage, stored on products.image_url) rather than the emoji
  // stand-in this used to be. Optional: the inventory list shows an icon
  // placeholder (see (dashboard)/inventory/page.tsx) whenever a product has
  // none — never a random stock photo.
  imageUrl?: string;
  // Further photos after imageUrl, in display order (products.extra_image_urls,
  // at most MAX_EXTRA_IMAGES). The customer app swipes through cover + these.
  extraImageUrls?: string[];
  // Flavours customers pick from (product_options); empty = none.
  options?: ProductOption[];
  // Chicken only (Meat, Eggs & Fish): customers pick small/medium/large
  // pieces, and from bulkMinKg kg in one order it is a bulk order the store
  // confirms (products.cut_options_enabled / bulk_min_kg).
  cutOptionsEnabled?: boolean;
  bulkMinKg?: number | null;
  // Charge the store no commission on this product (products.waive_commission).
  waiveCommission?: boolean;
  // Card shows the price per kg / L / piece (products.show_unit_price).
  showUnitPrice?: boolean;
  // Can be booked into the early morning slot (products.morning_slot):
  // milk, bread, fish. Not for pre-order-only products.
  morningSlot?: boolean;
  // Fish delivery type (products.slot_delivery): 'none' quick delivery only,
  // 'optional' now or at a time the customer picks, 'required' pre-order
  // only (delivered at a picked time). Not for bulk pre-order products.
  slotDelivery?: 'none' | 'optional' | 'required';
  // Drinks: sold chilled, at room temperature, or both (customer picks)
  // (products.serving_options). Empty = no choice shown.
  servingOptions?: Serving[];
  // Pre-order only (products.preorder_*): shown solely in the customer Home
  // Pre-orders section, ordered for a later day/slot at least preorderMinQty.
  preorderEnabled?: boolean;
  preorderMinQty?: number;
  preorderLeadDays?: number;
  // Undefined only while the database has no nutrition column yet.
  nutrition?: import('./nutrition').Nutrition | null;
  // Undefined only while the database has no ingredients column yet.
  ingredients?: string | null;
  // Pastel card background extracted from imageUrl at upload time
  // (lib/bgColor.ts, app/api/upload), or a category tint / neutral mist
  // when extraction wasn't possible — see lib/productValidation.ts
  // toProductRow's own note on the full fallback chain. Always set on any
  // product written through this dashboard (products.bg_color is NOT NULL
  // with a mist default), so this is only optional for products fetched
  // before the column existed.
  bgColor?: string;
  // MRP — only shown (struck through, next to price) when it's actually
  // higher than price, same convention as the customer app's own
  // originalPrice on Product (apps/customer/src/screens/home/products/types.ts).
  originalPrice?: number;
  // Same fields the customer app's own ProductCard reads (apps/customer/
  // src/screens/home/products/types.ts) — a store owner sets these when
  // listing a product, they're not admin-computed. localName/isVeg apply
  // to any product; freshnessTag is picked from FRESHNESS_TAG_PRESETS
  // (mock-data.ts) rather than free text, so the customer app doesn't end
  // up with a dozen near-duplicate ribbon strings across stores.
  localName?: string;
  isVeg?: boolean | null;
  freshnessTag?: string;
  // Shown on the customer app's ProductDetailSheet (that Product's own
  // description field) — a short paragraph, not required for a card to be
  // listable at all, same optional-with-graceful-fallback pattern as the
  // rest of this block.
  description?: string;
  // Per-size pricing (Blinkit/Instamart model) — variants[0] is always the
  // default/primary listing, and its price/unit are exactly what price/unit
  // above already hold (denormalized server-side, see lib/productValidation.ts
  // toProductRow). A product with only one size still has exactly one
  // variant here, never zero.
  variants: ProductVariant[];
  // Real sub_categories.id this product shows under on the customer app's
  // CategoryDetailScreen (GET /categories/subcategories/:id/products) —
  // independent of `category` above (the free-text PRODUCT_CATEGORIES
  // field), see lib/productValidation.ts's own note on why the two aren't
  // unified yet. Optional — a product with none just doesn't appear in any
  // category browse grid, only in the general catalog feeds.
  subCategoryId?: string;
  // Brand (brands table); none for loose produce and local items.
  // null on save clears it.
  brandId?: string | null;
  // Master item (catalogue_items) this product was added from.
  catalogueItemId?: string | null;
  brandName?: string;
  // 'pending' when a store owner added/edited it from the partner app
  // (backend's POST/PATCH /partner/products) — invisible on every
  // customer-facing feed until this flips to 'approved' (see this
  // dashboard's own Inventory page, approve/reject buttons). Products this
  // dashboard adds itself insert as 'approved' directly — a founder adding
  // one already is the approval. Optional on NewProductInput (Omit<Product,
  // 'id' | 'storeName'>) — always server-assigned on write, never sent by
  // Add/EditProductModal; always present on anything read back via
  // mapRowToProduct.
  approvalStatus?: 'pending' | 'approved' | 'rejected';
  // Separate from merchant approval and stock; false keeps this listing in
  // Admin while the temporary customer catalogue selection is active.
  customerVisible?: boolean;
  // Contact shadow in the customer app (migration 20261212090000): the cover
  // photo is a real cut-out, the product's own toggle, and the photo from
  // before background removal (to switch back).
  imageHasAlpha?: boolean;
  shadowEnabled?: boolean;
  originalImageUrl?: string;
  // A partner-submitted photo awaiting founder review (products.pending_image_url).
  // The product keeps showing its live imageUrl until admin approves this on
  // the Approvals screen's Products tab (app/api/products/[id]/image-review).
  // null = nothing pending; undefined only for rows read before the column existed.
  pendingImageUrl?: string | null;
  // Approvals only: photos after the cover in a queued catalogue-site photo set,
  // and the catalogue editor email that added the product.
  pendingExtraImageUrls?: string[] | null;
  submittedBy?: string | null;
  // A partner's name / pack-price edit to this LIVE product awaiting review
  // (products.pending_changes, migration 115). The fields above stay the
  // approved values customers see until the Approvals screen approves it
  // (app/api/products/[id]/change-review). null = nothing queued.
  pendingChanges?: PendingProductChanges | null;
  pendingChangesAt?: string | null;
  // Total counted packs across sizes (products.stock_quantity); null when
  // stock tracking is off (checkout refuses such products).
  stockQuantity?: number | null;
}

export interface PendingProductChanges {
  name?: string;
  price?: number;
  originalPrice?: number | null;
  unit?: string;
  variants?: ProductVariant[];
}

export const SERVINGS = ['chilled', 'room_temperature'] as const;
export type Serving = typeof SERVINGS[number];
export const SERVING_LABEL: Record<Serving, string> = { chilled: 'Chilled', room_temperature: 'Room temperature' };

// One type of a product (a flavour, or a cut such as Steaks), sold in its own sizes or sharing the product's.
export interface ProductOption {
  stockQuantity?: number | null;
  priceOverrides?: Record<string, { price?: number; originalPrice?: number }>;
  /** This type's own sizes, prices and stock; empty = it shares the product's. */
  packs?: ProductVariant[];
  /** Stable identity for an unsaved editor row; never persisted. */
  editorId?: string;
  extraImageUrls?: string[];
  id?: string;
  name: string;
  imageUrl?: string;
  isAvailable: boolean;
}

export interface ProductVariant {
  id?: string;
  unitType: 'g' | 'kg' | 'ml' | 'l' | 'pc';
  quantity: number;
  price: number;
  originalPrice?: number;
  // Counted retail packs of this size on hand (product_variants.
  // stock_quantity). Checkout only sells counted packs, so Add/Edit require
  // it; undefined = never counted.
  stockQuantity?: number;
  // Gloceries' extra in rupees on top of `price` (the store price). Admin
  // only; customers pay price + this, capped at MRP (customerUnitPrice).
  platformMarkup?: number;
  // No stock was given, so the default (7) was used; approval points it out.
  stockDefaulted?: boolean;
}

// What AddProductModal actually collects and POSTs to /api/products —
// everything Product has except `id` (DB-generated on insert) and
// `storeName` (the API derives it server-side via the stores join, same
// mapRowToProduct used for reads — the modal only knows storeId, picked
// from a real StoreOption).
export type NewProductInput = Omit<Product, 'id' | 'storeName' | 'brandName'>;

// A brand a product can belong to (Amul, Cadbury, ...), picked or created
// from the product form. The logo shows next to the brand in the apps.
export interface Brand {
  id: string;
  name: string;
  logoUrl?: string;
  isActive: boolean;
}

// Categories screen — the real name+photo pair the customer app's own
// Categories browse grid reads (backend/src/routes/categories.ts ->
// apps/customer/src/components/CategorySections/), not a hardcoded UI
// string. sortOrder controls the grid's left-to-right/top-to-bottom order;
// a founder reordering categories is a real, expected operation (a bigger
// zone's top categories should show first), not a one-time setup step.
export interface Category {
  id: string;
  name: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  // Shown in the Home screen's category section (the Categories screen
  // lists every active category regardless).
  showOnHome: boolean;
  // Which title/group this category shows under on the customer app's
  // Categories screen (e.g. "Groceries & Staples") — see CategorySection
  // below. Optional at the type level since a category can technically
  // exist without one (RLS: on_delete set null if its section is removed),
  // but AddCategoryModal/EditCategoryModal require picking one — a
  // category with no title has nowhere to render on the grouped grid.
  sectionId?: string;
}

// A title heading on the customer app's Categories screen — "Groceries &
// Staples", "Snacks & Drinks", etc. — grouping several Category tiles
// underneath it. Managed from the Categories page's own "Titles" strip,
// separate from any single category's edit modal since a title is a peer
// of categories, not a child of one.
export interface CategorySection {
  id: string;
  name: string;
  sortOrder: number;
  // Home's category section shows this whole title (its tiles) when on.
  showOnHome: boolean;
}

export type NewCategoryInput = Omit<Category, 'id'>;

// Home screen's own top category-tab row (All/Groceries/Fresh/Bakery/...,
// apps/customer/src/screens/home/components/CategoryTabs.tsx) and each
// tab's tile grid — deliberately separate from Category/CategorySection
// above (the main Categories browse screen's own data). Editing one must
// never touch the other, per an explicit ask — this dashboard's own
// "Home Categories" page (app/(dashboard)/home-categories) is a
// completely separate screen from "Categories" for exactly that reason.
export interface HomeTab {
  showInQuickCategories?: boolean | null;
  quickSortOrder?: number | null;
  quickCategoryId?: string | null;
  quickSubcategoryId?: string | null;

  id: string;
  name: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  // Categories-page section whose categories this tab shows as tiles, after
  // its own tiles (home_tabs.section_id, backend GET /home-tabs).
  sectionId: string | null;
}

export interface HomeTabTile {
  id: string;
  homeTabId: string;
  name: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  // migration 097 — where tapping the tile navigates (null = nowhere).
  linkType: HomeTabTileLinkType | null;
  linkId: string | null;
}

export type HomeTabTileLinkType = 'category' | 'subcategory' | 'store';

// "Ads and poster for different category" — a tab's own promo banner(s),
// same isolation reasoning as HomeTab/HomeTabTile above. Image only, no
// badge/heading/subheading text — per an explicit ask to drop the text
// entirely and keep this a pure image poster. Rendered by apps/customer's
// PosterBanner.tsx across every tab (generic + the 4 hand-built rich
// screens alike).
export interface HomeTabBanner {
  id: string;
  homeTabId: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export type NewHomeTabInput = Omit<HomeTab, 'id'>;
export type NewHomeTabTileInput = Omit<HomeTabTile, 'id'>;
export type NewHomeTabBannerInput = Omit<HomeTabBanner, 'id'>;

// Provider ownership is immutable: historic payments remain with the account
// that collected them. New checkouts use Razorpay; unknown rows fail closed.
export type PaymentProvider = 'razorpay' | 'cashfree' | 'unknown';
export type RefundStatus = 'none' | 'processing' | 'completed' | 'failed' | 'manual_required';

export const RAZORPAY_DASHBOARD_URL = 'https://dashboard.razorpay.com/app/payments';

export function paymentProviderLabel(provider: unknown): string {
  if (provider === 'razorpay') return 'Razorpay';
  if (provider === 'cashfree') return 'Previous provider (Cashfree)';
  return 'Unknown provider — review required';
}

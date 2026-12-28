// Shared shape for every product card on Home — Fresh Fish, Today's Steal
// Deals, Everyday essentials, Coastal Kitchen picks all use this, not their
// own copy. See ProductCard.tsx.

import type { Serving } from '../../../store/cartIdentity';

export interface ProductOption {
  availableQuantity?: number;
  /** This type's own sizes; absent = it is sold in the product's sizes. */
  packs?: NonNullable<Product['variants']>;
  prices?: Record<string, { price: number; originalPrice?: number; unitPriceLabel?: string }>;
  imageUrls?: string[];
  id: string;
  name: string;
  imageUrl?: string;
  isAvailable: boolean;
}

export interface Product {
  /** Keep detail recommendations inside a store-specific browsing session. */
  browseStoreId?: string;
  /** Search match only: opens this real flavour while preserving the main product. */
  initialOptionId?: string;
  id: string;
  isAvailable?: boolean;
  /** Only the types can be bought: the plain product itself is sold out. */
  mainSoldOut?: boolean;
  unavailableReason?: 'out_of_stock' | 'stock_unconfirmed' | 'product_unavailable';
  storeOpening?: import('../../../utils/storeOpening').StoreOpening;
  availableQuantity?: number;
  totalAvailableQuantity?: number;
  defaultVariantId?: string;
  name: string;
  localName: string;
  weight: string;
  price: number;
  originalPrice?: number;
  rating: number;
  ratingCount: string;
  imageSeed: string;
  // Real uploaded photo (products.image_url, set via admin's Inventory —
  // see apps/admin/src/lib/supabase/products.ts) — falls back to the
  // shared placeholder image (imageSeed) when a product has none yet.
  imageUrl?: string;
  // Every real photo in display order, cover (imageUrl) first, then
  // products.extra_image_urls set in admin. ProductImageGallery swipes
  // through these when there is more than one.
  imageUrls?: string[];
  // Contact shadow (theme/productShadow.ts): the cover photo is a real
  // cut-out, and the product's own toggle. Missing means no shadow.
  imageHasAlpha?: boolean;
  shadowEnabled?: boolean;
  // Pastel color extracted from imageUrl at upload time (admin's
  // lib/bgColor.ts, products.bg_color) — the card's own image tile
  // background, so a no-background product photo sits on a color pulled
  // from itself instead of a flat mismatched box. Falls back to the
  // --mist token when unset (mock products, or real ones from before this
  // column existed).
  bgColor?: string;
  // Chicken products (products.cut_options_enabled, admin toggle): the
  // customer picks a cut size, and bulkMinKg (if set) is the cart weight of
  // this product from which the order becomes a bulk order.
  cutOptions?: boolean;
  // Flavours (product_options), sorted; empty/undefined = none. A product
  // can also be purchased as the original item, without an added option.
  options?: ProductOption[];
  // Drinks: chilled / room temperature offered (products.serving_options).
  // Two = the customer picks one on the detail view; one = served that way.
  servingOptions?: Serving[];
  // Pre-order only: ordered in bulk (at least minQty) for a day at least
  // leadDays ahead and a delivery slot, from the Home Pre-orders section.
  preorder?: { minQty: number; leadDays: number };
  // Fish delivery type (backend migration 20261207120000): 'required' =
  // pre-order only (delivered at a time picked in the cart), 'optional' =
  // now or at a picked time. Absent = quick delivery only.
  slotDelivery?: 'optional' | 'required';
  // Brand shown above the name on cards (products.brand_id -> brands.name).
  brandName?: string;
  // "₹63.6/kg" for the default size, set only when the admin turned it on
  // for this product (products.show_unit_price; api/products.ts).
  unitPriceLabel?: string;
  bulkMinKg?: number;
  // Veg (true) / non-veg (false) as set in Admin. Absent when not set: the
  // cards then show no veg/non-veg mark at all.
  isVeg?: boolean;
  // Admin product badge saved in products.freshness_tag. Freshness presets
  // retain their wording; configured tags appear as compact coloured pills.
  freshnessTag?: string;
  // ProductDetailSheet-only fields — all optional, the sheet hides the
  // rows that need them (breadcrumb link, description paragraph, seller
  // row, replacement-policy row) rather than showing an empty gap when a
  // data.ts entry doesn't set them.
  description?: string;
  categoryLabel?: string;
  // Seller/store this listing belongs to.
  storeName?: string;
  // Real products.store_id — every real product feed (routes/stores.ts)
  // joins stores, so this is always set on anything that came from the
  // backend (mock/local data.ts entries are the only ones that'd omit it).
  // What useCartStore uses to enforce single-store-per-order at add-to-cart
  // time (CLAUDE.md: "Multi-store cart... enforced at schema and UI
  // level") and what POST /orders needs to know which store an order
  // belongs to.
  storeId?: string;
  // Real storefront photo (stores.photo_url, set via admin's Add Store form
  // -> ProductImageUpload with bucket="store-images", a separate Storage
  // bucket from product photos — see backend/src/routes/stores.ts's own
  // note on why). ProductDetailInfo's seller row falls back to the shared
  // placeholder image when a store has none.
  storePhotoUrl?: string;
  replacementPolicy?: string;
  // Estimated minutes to delivery — CLAUDE.md's own status-only tracking
  // rule (no live GPS/ETA math) means this is a store-set expectation, not
  // a computed live estimate.
  deliveryEtaMinutes?: number;
  // Pack-size chips on ProductCardView (e.g. ['250 g', '1 kg']) — UI
  // selection only, doesn't change price/weight below it there (that
  // card's own compact chip row has no room for a full price readout per
  // size). Falls back to a single non-interactive chip showing `weight`
  // when unset, so products without explicit options still show
  // something instead of an empty row. ProductDetailSheet uses the richer
  // `variants` field below instead, where each size genuinely can have its
  // own real price.
  sizeOptions?: string[];
  // Real per-size pricing (backend's product_variants table — see
  // backend/src/lib/products.ts's own note: "250 g Onion at ₹15 and 1 kg
  // Onion at ₹52 are two variant rows under one product... each size
  // genuinely has its own price"). Powers ProductVariantOptions.tsx's
  // card-grid selector on ProductDetailSheet — only rendered when this has
  // more than one entry; a single-variant or variant-less product falls
  // back to the plain weight/price display, same as before this field
  // existed. `id` is the real product_variants row id, used to key that
  // specific size as its own cart line (so "250 g" and "1 kg" of the same
  // product can both sit in the cart at their own real prices instead of
  // colliding under one product id).
  variants?: { availableQuantity?: number; id: string; isAvailable?: boolean; unavailableReason?: Product['unavailableReason']; label: string; price: number; originalPrice?: number; unitPriceLabel?: string }[];
  // "Store details" on the product page. FSSAI display is a real requirement
  // for Indian food listings; a missing number is left out, never made up.
  sellerDetails?: {
    name: string;
    fssaiNumber?: string;
    address: string;
  };
  // "Product details" table, typed by an admin from the pack label.
  // `style: 'table'` is the pack-label grid: `more` holds columns 3 and 4, `bold`
  // is per cell, and a `full` row is one line across the table.
  nutrition?: {
    basis: string;
    rows: { label: string; value: string; more?: string[]; bold?: boolean[]; full?: boolean; join?: boolean }[];
    style?: 'table';
    columns?: number;
    note?: string;
    // The pack table is gold like a printed label unless admin picks white.
    tone?: 'white';
  };
  // Ingredient list, shown as typed from the pack label.
  ingredients?: string;
  // "Similar products" horizontal row on ProductDetailSheet
  // (SimilarProductsRow) — a flat list of other Products to show, not a
  // computed recommendation. Optional; most data.ts entries won't set it.
  relatedProducts?: Product[];
}

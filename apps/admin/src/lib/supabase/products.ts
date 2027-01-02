import { customerVisibilityColumn, shadowColumns, slotDeliveryColumn, nutritionColumn, ingredientsColumn } from './quickTabScope';
// Maps between the real public.products (+ product_variants, + joined store
// name/district) and this dashboard's own Product type (lib/types.ts), plus
// the two client-side reads Inventory needs (fetchProducts,
// fetchStoreOptions). Both go through admin-checked server routes
// (GET /api/products, GET /api/stores) that read with the service role —
// the browser anon client is RLS-limited to approved products of active
// stores, so pending products came back without their real sizes (and a
// save then replaced them) and inactive stores read as "Unknown store".
// Writes live in app/api/products/* too, see lib/supabase/admin.ts's note.

import type { PendingProductChanges, Product, ProductOption, ProductVariant, Serving, StockStatus, Store } from '../types';
import type { UnitType } from '../product-options';
import type { StoreOption } from '../../../../../packages/product-form/src/lib/storeOption';

interface ProductVariantRow {
  id: string;
  unit_type: UnitType;
  quantity: number;
  price: number;
  original_price: number | null;
  is_default: boolean;
  stock_quantity: number | null;
  platform_markup: number | string | null;
  // The type this size belongs to; absent before migration 20261223150000.
  option_id?: string | null;
}

export interface ProductRow {
  created_at?: string;
  customer_visible?: boolean;
  id: string;
  store_id: string;
  name: string;
  unit: string;
  price: number;
  original_price: number | null;
  category: string;
  stock_status: StockStatus;
  image_url: string | null;
  extra_image_urls: string[] | null;
  cut_options_enabled: boolean | null;
  waive_commission: boolean | null;
  show_unit_price: boolean | null;
  morning_slot?: boolean | null;
  slot_delivery?: 'none' | 'optional' | 'required' | null;
  serving_options?: Serving[] | null;
  preorder_enabled?: boolean | null;
  preorder_min_qty?: number | null;
  preorder_lead_days?: number | null;
  nutrition?: Product['nutrition'];
  ingredients?: string | null;
  bulk_min_kg: number | string | null;
  bg_color: string | null;
  local_name: string | null;
  is_veg: boolean | null;
  freshness_tag: string | null;
  description: string | null;
  sub_category_id: string | null;
  quick_tab_key?: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  // A partner-submitted photo awaiting founder review — the product stays
  // live on its OLD image_url until admin approves/rejects this via
  // app/api/products/[id]/image-review. Null = nothing pending.
  pending_image_url: string | null;
  // Contact shadow (migration 20261212090000); absent until it is applied.
  image_has_alpha?: boolean;
  shadow_enabled?: boolean;
  original_image_url?: string | null;
  // Partner name/price edit to a live product awaiting review (migration 115).
  pending_changes: PendingChangesRow | null;
  pending_changes_at: string | null;
  stock_quantity: number | null;
  stock_tracking_enabled: boolean;
  stores: { name: string; district: string } | null;
  brand_id?: string | null;
  brands?: { name: string } | null;
  product_variants: ProductVariantRow[];
  product_options?: { stock_quantity?: number | null; id: string; name: string; image_url: string | null; extra_image_urls?: string[] | null; price_overrides?: Record<string, { price: number; original_price?: number }>; sort_order: number; is_available: boolean }[] | null;
}

export const PRODUCT_SELECT =
  'id, created_at, store_id, name, unit, price, original_price, category, stock_status, image_url, extra_image_urls, cut_options_enabled, bulk_min_kg, waive_commission, show_unit_price, morning_slot, slot_delivery, serving_options, preorder_enabled, preorder_min_qty, preorder_lead_days, brand_id, brands(name), bg_color, local_name, is_veg, freshness_tag, description, sub_category_id, quick_tab_key, approval_status, pending_image_url, pending_changes, pending_changes_at, stock_quantity, stock_tracking_enabled, stores(name, district), product_variants(*), product_options(*), image_has_alpha, shadow_enabled, original_image_url, nutrition, ingredients';
const SHADOW_COLUMNS = ', image_has_alpha, shadow_enabled, original_image_url';

export function productColumns(scoped: boolean) {
  const withSlot = slotDeliveryColumn ? PRODUCT_SELECT : PRODUCT_SELECT.replace(' slot_delivery,', '');
  const columns = shadowColumns ? withSlot : withSlot.replace(SHADOW_COLUMNS, '');
  const withNutrition = nutritionColumn ? columns : columns.replace(', nutrition', '');
  const withIngredients = ingredientsColumn ? withNutrition : withNutrition.replace(', ingredients', '');
  const visibleColumns = customerVisibilityColumn ? `${withIngredients}, customer_visible` : withIngredients;
  return scoped ? visibleColumns : visibleColumns.replace(', quick_tab_key', '');
}

function mapVariants(rows: ProductVariantRow[], product: ProductRow): ProductVariant[] {
  // is_default first, then insertion order for the rest — mirrors how
  // toVariantPayload (lib/productValidation.ts) always sends index 0 as the
  // default, so a round-tripped product's size list comes back in the same
  // order a founder entered it.
  return [...rows]
    .sort((a, b) => Number(b.is_default) - Number(a.is_default))
    .map((row) => {
      // A single uncounted pack is tracked at product level (the rule
      // checkout uses), so show that count for it.
      const count = row.stock_quantity ?? (product.product_variants.length === 1 && product.stock_tracking_enabled ? product.stock_quantity : null);
      return {
        id: row.id,
        unitType: row.unit_type,
        quantity: Number(row.quantity),
        price: Number(row.price),
        originalPrice: row.original_price != null ? Number(row.original_price) : undefined,
        stockQuantity: count ?? undefined,
        platformMarkup: Number(row.platform_markup ?? 0) || undefined,
      };
    });
}

// Only for a legacy product with no product_variants rows: rebuild its one
// size from the denormalized products.unit ("250 g", "1 L") so saving it
// writes that real size, not a made-up 1 g pack.
function fallbackVariant(row: ProductRow): ProductVariant {
  const match = /^(\d+(?:\.\d+)?)\s*(g|kg|ml|l|pc)$/i.exec(row.unit.trim());
  const unitType = (match?.[2]?.toLowerCase() ?? 'pc') as ProductVariant['unitType'];
  return {
    unitType,
    quantity: match ? Number(match[1]) : 1,
    price: Number(row.price),
    originalPrice: row.original_price != null ? Number(row.original_price) : undefined,
    stockQuantity: row.stock_tracking_enabled && row.stock_quantity != null ? row.stock_quantity : undefined,
  };
}

interface PendingChangesRow {
  name?: string;
  price?: number | string;
  original_price?: number | string | null;
  unit?: string;
  variants?: { id?: string; unit_type: ProductVariant['unitType']; quantity: number | string; price: number | string; original_price?: number | string | null; stock_quantity?: number | null }[];
}

function mapPendingChanges(row: PendingChangesRow | null | undefined): PendingProductChanges | null {
  if (!row) return null;
  return {
    name: row.name,
    price: row.price != null ? Number(row.price) : undefined,
    originalPrice: row.original_price != null ? Number(row.original_price) : null,
    unit: row.unit,
    variants: row.variants?.map((v) => ({
      id: v.id,
      unitType: v.unit_type,
      quantity: Number(v.quantity),
      price: Number(v.price),
      originalPrice: v.original_price != null ? Number(v.original_price) : undefined,
      stockQuantity: v.stock_quantity ?? undefined,
    })),
  };
}

export function mapRowToProduct(row: ProductRow): Product {
  const variants = mapVariants((row.product_variants ?? []).filter((v) => !v.option_id), row);

  return {
    createdAt: row.created_at,
    customerVisible: row.customer_visible,
    id: row.id,
    name: row.name,
    category: row.category,
    storeId: row.store_id,
    storeName: row.stores?.name ?? 'Unknown store',
    price: Number(row.price),
    originalPrice: row.original_price ? Number(row.original_price) : undefined,
    unit: row.unit,
    stockStatus: row.stock_status,
    imageUrl: row.image_url ?? undefined,
    extraImageUrls: row.extra_image_urls ?? [],
    options: [...(row.product_options ?? [])].sort((a, b) => a.sort_order - b.sort_order)
      .map((o): ProductOption => ({ stockQuantity: o.stock_quantity ?? null, id: o.id, name: o.name, imageUrl: o.image_url ?? undefined, extraImageUrls: o.extra_image_urls ?? [], priceOverrides: Object.fromEntries(Object.entries(o.price_overrides ?? {}).map(([key, value]) => [key, { price: value.price, originalPrice: value.original_price }])), packs: mapVariants((row.product_variants ?? []).filter((v) => v.option_id === o.id), row), isAvailable: o.is_available })),
    cutOptionsEnabled: row.cut_options_enabled === true,
    waiveCommission: row.waive_commission === true,
    showUnitPrice: row.show_unit_price === true,
    morningSlot: row.morning_slot === true,
    // Absent until the fish migration is applied: then the field is never sent.
    slotDelivery: row.slot_delivery == null ? undefined : row.slot_delivery === 'optional' || row.slot_delivery === 'required' ? row.slot_delivery : 'none',
    servingOptions: row.serving_options ?? [],
    preorderEnabled: row.preorder_enabled === true,
    preorderMinQty: row.preorder_min_qty ?? 1,
    preorderLeadDays: row.preorder_lead_days ?? 0,
    // Stays undefined until the nutrition migration is applied.
    nutrition: row.nutrition,
    ingredients: row.ingredients,
    bulkMinKg: row.bulk_min_kg == null ? null : Number(row.bulk_min_kg),
    bgColor: row.bg_color ?? undefined,
    localName: row.local_name ?? undefined,
    isVeg: row.is_veg,
    freshnessTag: row.freshness_tag ?? undefined,
    description: row.description ?? undefined,
    subCategoryId: row.sub_category_id ?? undefined,
    brandId: row.brand_id ?? undefined,
    brandName: row.brands?.name ?? undefined,
    approvalStatus: row.approval_status,
    quickTabKey: row.quick_tab_key ?? undefined,
    pendingImageUrl: row.pending_image_url,
    imageHasAlpha: row.image_has_alpha === true,
    shadowEnabled: row.shadow_enabled !== false,
    originalImageUrl: row.original_image_url ?? undefined,
    pendingChanges: mapPendingChanges(row.pending_changes),
    pendingChangesAt: row.pending_changes_at,
    // Falls back to a single variant built from the product row's own
    // denormalized price/unit if product_variants is somehow empty (a
    // product written before this table existed) — Edit should never show
    // a product with zero sizes to edit.
    variants: variants.length > 0 ? variants : [fallbackVariant(row)],
    stockQuantity: row.stock_tracking_enabled ? row.stock_quantity : null,
  };
}

async function readJson<T>(path: string, failure: string): Promise<T> {
  const res = await fetch(path, { cache: 'no-store' });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? failure);
  return body as T;
}

export async function fetchProducts(): Promise<Product[]> {
  return readJson<Product[]>('/api/products', 'Could not load products.');
}

export type { StoreOption };

export async function fetchStoreOptions(): Promise<StoreOption[]> {
  const stores = await readJson<Store[]>('/api/stores', 'Could not load stores.');
  return stores.map((store) => ({ id: store.id, name: store.name, district: store.district }));
}

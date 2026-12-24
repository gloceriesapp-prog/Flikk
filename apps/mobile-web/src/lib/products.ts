// Customer API product rows -> the card model. Ported from the customer app's
// mapApiProduct (apps/customer/src/api/products.ts) — same default-variant and
// stock rules, so web and app always agree on what is buyable. Prices are the
// customer prices the API already returns (pack markup applied server-side).

export interface ApiVariant {
  id: string;
  unit_type: string;
  quantity: number;
  price: number;
  original_price: number | null;
  is_default: boolean;
  stock_quantity?: number | null;
  platform_markup?: number | string | null; // only on raw store feeds (home-preview)
}

export interface ApiOption {
  id: string;
  name: string;
  is_available?: boolean;
  stock_quantity?: number | null;
  sort_order?: number;
  // Per pack id ("base" when the product has no packs), from the API.
  customer_prices?: Record<string, { price: number; original_price?: number | null }>;
}

export interface ApiProduct {
  id: string;
  store_id: string;
  name: string;
  local_name?: string | null;
  category: string;
  sub_category_id?: string | null;
  quick_tab_key?: string | null;
  unit?: string | null;
  price: number;
  original_price: number | null;
  image_url: string | null;
  bg_color?: string | null;
  is_in_stock?: boolean;
  stock_status?: string;
  approval_status?: string;
  stock_tracking_enabled?: boolean;
  stock_quantity?: number | null;
  cut_options_enabled?: boolean | null;
  serving_options?: string[] | null;
  product_variants?: ApiVariant[];
  product_options?: ApiOption[] | null;
  stores?: { name?: string } | null;
}

export type CutSize = "small" | "medium" | "large";
export type Serving = "chilled" | "room_temperature";
export const CUT_SIZES: CutSize[] = ["small", "medium", "large"];
const SERVINGS: Serving[] = ["chilled", "room_temperature"];

export interface Pack {
  id: string;
  label: string;
  price: number;
  mrp: number;
  available: boolean;
}

export interface Flavour {
  id: string;
  name: string;
  available: boolean;
  prices: Record<string, { price: number; mrp: number }>; // pack id or "base"
}

export interface Product {
  id: string;
  storeId: string;
  storeName: string | null;
  name: string;
  localName: string | null;
  category: string;
  unit: string;
  price: number;
  mrp: number;
  imageUrl: string | null;
  bgColor: string | null;
  variantId: string | null;
  available: boolean;
  packs: Pack[];
  flavours: Flavour[];
  needsCut: boolean; // chicken: small/medium/large pieces, required at checkout
  servings: Serving[]; // chilled / room temperature; a choice when 2
}

// What the shopper picked for one cart line. Same fields the backend's
// checkout line key uses (product, pack, cut, flavour, serving).
export interface Choice {
  variantId: string | null;
  optionId: string | null;
  cutSize: CutSize | null;
  serving: Serving | null;
}

export function packLabel(unitType: string, quantity: number): string {
  const amount = Number.isInteger(quantity) ? String(quantity) : quantity.toFixed(2).replace(/\.?0+$/, "");
  return `${amount} ${unitType === "l" ? "L" : unitType}`;
}

// Mirror of packages/product-options/chicken.cjs (the backend's rule for
// when a cut size is required). Classify by category, never product name,
// except raw chicken listed under a broad meat category.
export function isChickenProduct(category: string, name: string, cutOptionsEnabled?: boolean | null): boolean {
  if (cutOptionsEnabled === true || /(^|[^a-z])chicken([^a-z]|$)/i.test(category)) return true;
  const meat = /^(?:non[\s_-]*veg(?:etarian)?|meat(?:\s*(?:&|and)\s*seafood)?|meat,\s*poultry\s*&\s*seafood|poultry)$/i.test(category.trim());
  return meat && /(^|[^a-z])chicken([^a-z]|$)/i.test(name);
}

// Mirror of backend lib/customerPrice.ts customerUnitPrice: a pack's fixed
// platform markup, never above MRP. Browse feeds already apply it and drop
// the field; raw store feeds (/stores/:id/home-preview) still carry it.
export function customerUnitPrice(storePrice: number, markup: number | string | null | undefined, mrp: number | null | undefined): number {
  const withMarkup = Math.round((storePrice + Math.max(Number(markup ?? 0) || 0, 0)) * 100) / 100;
  if (mrp == null || !(Number(mrp) > 0)) return withMarkup;
  return Math.max(storePrice, Math.min(withMarkup, Number(mrp)));
}

function isAvailable(row: ApiProduct, variant: ApiVariant | undefined, variantCount: number): boolean {
  if (row.approval_status != null && row.approval_status !== "approved") return false;
  if (row.is_in_stock === false || row.stock_status === "out_of_stock") return false;
  if (row.stock_tracking_enabled === false || (row.stock_tracking_enabled && row.stock_quantity == null)) return false;
  if (row.stock_tracking_enabled && (row.stock_quantity ?? 0) <= 0) return false;
  if (variant?.stock_quantity === 0) return false;
  if (variant && variantCount > 1 && variant.stock_quantity == null) return false;
  return true;
}

export function toProduct(row: ApiProduct): Product {
  const variants = [...(row.product_variants ?? [])]
    .map((v) => (v.platform_markup == null ? v : { ...v, price: customerUnitPrice(Number(v.price), v.platform_markup, v.original_price) }))
    .sort((a, b) => Number(b.is_default) - Number(a.is_default));
  const variant =
    variants.find((v) => v.stock_quantity !== 0 && !(variants.length > 1 && v.stock_quantity == null)) ?? variants[0];
  const price = Number(variant?.price ?? row.price);
  const original = variant ? variant.original_price : row.original_price;
  const packs = variants.map((v) => {
    const p = Number(v.price);
    return { id: v.id, label: packLabel(v.unit_type, Number(v.quantity)), price: p, mrp: Math.max(p, Number(v.original_price ?? p)), available: isAvailable(row, v, variants.length) };
  });
  const flavours = [...(row.product_options ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((o) => ({
      id: o.id,
      name: o.name,
      available: o.is_available !== false && o.stock_quantity !== 0,
      prices: Object.fromEntries(
        Object.entries(o.customer_prices ?? {}).map(([key, v]) => [key, { price: Number(v.price), mrp: Math.max(Number(v.price), Number(v.original_price ?? v.price)) }]),
      ),
    }));
  return {
    id: row.id,
    storeId: row.store_id,
    storeName: row.stores?.name ?? null,
    name: row.name,
    localName: row.local_name?.trim() || null,
    category: row.category,
    unit: variant ? packLabel(variant.unit_type, Number(variant.quantity)) : (row.unit ?? ""),
    price,
    mrp: Math.max(price, Number(original ?? price)),
    imageUrl: row.image_url,
    bgColor: row.bg_color ?? null,
    variantId: variant?.id ?? null,
    available: isAvailable(row, variant, variants.length),
    packs,
    flavours,
    needsCut: isChickenProduct(row.category ?? "", row.name ?? "", row.cut_options_enabled),
    servings: (row.serving_options ?? []).filter((s): s is Serving => SERVINGS.includes(s as Serving)),
  };
}

// Plain "+" adds the default pack; anything else opens the options sheet.
export const needsChoice = (p: Product) => p.packs.length > 1 || p.flavours.length > 0 || p.needsCut || p.servings.length > 1;

export const defaultChoice = (p: Product): Choice => ({
  variantId: p.variantId,
  optionId: p.flavours.find((f) => f.available)?.id ?? null,
  cutSize: null,
  serving: p.servings.length === 1 ? p.servings[0] : null,
});

// Checkout rejects a chicken line without a cut, or a two-way serving without a pick.
export const isChoiceComplete = (p: Product, c: Choice) => (!p.needsCut || c.cutSize !== null) && (p.servings.length < 2 || c.serving !== null);

export const isChoiceAvailable = (p: Product, c: Choice) =>
  (p.packs.length === 0 ? p.available : !!p.packs.find((x) => x.id === c.variantId)?.available) &&
  (c.optionId === null || !!p.flavours.find((f) => f.id === c.optionId)?.available);

// Price, MRP and pack label for a choice. A flavour may price a pack differently.
export function priceFor(p: Product, c: Choice): { price: number; mrp: number; unit: string } {
  const pack = p.packs.find((x) => x.id === c.variantId);
  const base = pack ?? { price: p.price, mrp: p.mrp, label: p.unit };
  const flavour = p.flavours.find((f) => f.id === c.optionId)?.prices[pack?.id ?? "base"];
  return { price: flavour?.price ?? base.price, mrp: flavour?.mrp ?? base.mrp, unit: pack?.label ?? p.unit };
}

const CUT_LABEL: Record<CutSize, string> = { small: "Small pieces", medium: "Medium pieces", large: "Large pieces" };
const SERVING_LABEL: Record<Serving, string> = { chilled: "Chilled", room_temperature: "Room temperature" };
export const cutLabel = (c: CutSize) => CUT_LABEL[c];
export const servingLabel = (s: Serving) => SERVING_LABEL[s];

// "1 kg · Small pieces · Masala" for the cart and checkout.
export function choiceLabel(p: Product, c: Choice): string {
  return [
    priceFor(p, c).unit,
    c.optionId ? p.flavours.find((f) => f.id === c.optionId)?.name : null,
    c.cutSize ? CUT_LABEL[c.cutSize] : null,
    c.serving && p.servings.length > 1 ? SERVING_LABEL[c.serving] : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export const lineKey = (productId: string, c: Choice) => [productId, c.variantId, c.optionId, c.cutSize, c.serving].map((x) => x ?? "").join("|");

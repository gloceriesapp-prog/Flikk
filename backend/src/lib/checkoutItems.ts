import { AppError } from './errors.js';
import { flavourPriceOverride, type FlavourPrices } from './flavourPricing.js';
import { customerUnitPrice } from './customerPrice.js';
import { CUT_SIZES, SERVINGS, type CartItem, type CartProduct, type CutSize, type Serving } from './orderValidation.js';
import { isChickenProduct } from '../../../packages/product-options/chicken.cjs';

export interface CheckoutVariant {
  id: string;
  unit_type: string;
  quantity: number;
  price: number;
  original_price: number | null;
  is_default: boolean;
  stock_quantity?: number | null;
  // Gloceries' extra on this pack (admin only); 0 when absent.
  platform_markup?: number | string | null;
}
export interface CheckoutProduct extends CartProduct {
  name?: string | null;
  category?: string | null;
  unit?: string | null;
  original_price?: number | null;
  cut_options_enabled?: boolean | null;
  bulk_min_kg?: number | string | null;
  product_variants: CheckoutVariant[];
  // Flavours; a product with any needs one picked per line.
  product_options?: { stock_quantity?: number | null; id: string; is_available: boolean; price_overrides?: FlavourPrices }[] | null;
  // Chilled / room temperature offered; two = the customer picks one.
  serving_options?: Serving[] | null;
  // Pre-order only (Home Pre-orders section): bulk minimum and notice.
  preorder_enabled?: boolean | null;
  preorder_min_qty?: number | null;
  preorder_lead_days?: number | null;
  // Milk, bread, fish…: may be booked into a morning slot (lib/preorders.ts).
  morning_slot?: boolean | null;
  // Fish delivery type (migration 20261207120000, lib/preorders.ts).
  slot_delivery?: SlotDelivery | null;
}
export type SlotDelivery = 'none' | 'optional' | 'required';
export interface PricedCheckoutItem extends CartItem {
  store_id: string;
  variant_id: string | null;
  // What the customer pays per unit; the store is paid store_unit_price.
  unit_price_at_order: number;
  store_unit_price: number;
  unit_at_order: string;
  variant_mrp_at_order: number;
  cut_size: CutSize | null;
  option_id: string | null;
  serving: Serving | null;
  // This product reaches its bulk_min_kg in the cart; any bulk line makes
  // the order a bulk order (create_order sets orders.is_bulk).
  bulk: boolean;
  // Days of notice for a pre-order product; null = instant delivery.
  preorder_lead_days: number | null;
  morning_slot: boolean;
  slot_delivery: SlotDelivery;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function checkoutTransactionError(code: string): AppError {
  if (code === 'P1001') return new AppError(409, 'CHECKOUT_INELIGIBLE', 'Shop hours or delivery eligibility changed. Review your cart.');
  if (code === 'P1003') return new AppError(409, 'PROMO_CHANGED', 'This promotion changed or expired. Refresh checkout.');
  if (code === 'P1002') return new AppError(409, 'STOCK_UNAVAILABLE', 'Stock changed. Reduce or remove unavailable items before ordering.');
  const changed = ['40001', 'P0001', '40P01'].includes(code);
  return new AppError(changed ? 409 : 500, changed ? 'CHECKOUT_CHANGED' : 'CHECKOUT_FAILED',
    changed ? 'A pack changed or became unavailable. Refresh your cart and try again.'
      : 'Could not create your order. Please try again.');
}

export function parseCheckoutItems(input: unknown): CartItem[] {
  if (!Array.isArray(input) || input.length === 0 || input.length > 100) {
    throw new AppError(400, 'INVALID_CART', 'Choose between 1 and 100 product packs.');
  }
  return input.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new AppError(400, 'INVALID_CART', 'Invalid product pack.');
    const row = item as Record<string, unknown>;
    if (typeof row.product_id !== 'string' || !UUID.test(row.product_id)
      || (row.variant_id != null && (typeof row.variant_id !== 'string' || !UUID.test(row.variant_id)))
      || (row.option_id != null && (typeof row.option_id !== 'string' || !UUID.test(row.option_id)))
      || (row.serving != null && !SERVINGS.includes(row.serving as Serving))
      || !Number.isInteger(row.quantity) || Number(row.quantity) < 1 || Number(row.quantity) > 999
      || (row.expected_unit_price != null && (typeof row.expected_unit_price !== 'number' || !Number.isFinite(row.expected_unit_price) || row.expected_unit_price < 0))) {
      throw new AppError(400, 'INVALID_CART', 'Choose a real product pack and a whole quantity between 1 and 999.');
    }
    if (row.cut_size != null && !CUT_SIZES.includes(row.cut_size as CutSize)) {
      throw new AppError(400, 'INVALID_CART', 'Choose a small, medium or large cut.');
    }
    // Ignore all client prices/pack labels. UUID normalization prevents aliases.
    return { product_id: row.product_id.toLowerCase(), variant_id: (row.variant_id as string | null | undefined)?.toLowerCase() ?? null,
      quantity: Number(row.quantity), expected_unit_price: row.expected_unit_price as number | undefined,
      cut_size: (row.cut_size as CutSize | null | undefined) ?? null,
      option_id: (row.option_id as string | null | undefined)?.toLowerCase() ?? null,
      serving: (row.serving as Serving | null | undefined) ?? null };
  });
}

export function priceCheckoutItems(items: CartItem[], products: CheckoutProduct[], purpose: 'checkout' | 'display' = 'checkout'): PricedCheckoutItem[] {
  const catalogue = new Map(products.map((product) => [product.id, product]));
  const lines = new Map<string, PricedCheckoutItem>();
  for (const item of items) {
    const product = catalogue.get(item.product_id);
    if (!product) throw new AppError(400, 'PRODUCT_NOT_FOUND', 'A product is no longer available. Remove it and try again.');
    if (purpose === 'checkout' && !product.is_in_stock) throw new AppError(409, 'STOCK_UNAVAILABLE', 'A selected product is out of stock.');
    const variants = product.product_variants;
    const variant = item.variant_id ? variants.find((v) => v.id === item.variant_id)
      : variants.find((v) => v.is_default) ?? (variants.length === 1 ? variants[0] : undefined);
    if ((item.variant_id || variants.length > 0) && !variant) {
      throw new AppError(400, 'VARIANT_UNAVAILABLE', 'The selected pack is no longer available. Choose a pack again.');
    }
    const options = product.product_options ?? [];
    const optionId = item.option_id ?? null;
    if (optionId) {
      const option = options.find((o) => o.id === optionId);
      if (!option) throw new AppError(400, 'FLAVOUR_UNAVAILABLE', 'That flavour is no longer offered. Remove it and add it again.');
      if (purpose === 'checkout' && (!option.is_available || option.stock_quantity === 0)) throw new AppError(409, 'FLAVOUR_UNAVAILABLE', 'That flavour is out of stock. Choose another flavour.');
    }
    const override = flavourPriceOverride(options.find(option => option.id === optionId)?.price_overrides, variant);
    const storePrice = Number(override?.price ?? variant?.price ?? product.price);
    const mrp = override?.original_price ?? (variant ? variant.original_price : product.original_price);
    // Products without packs carry no markup (snapshot_order_item_variant).
    const price = variant ? customerUnitPrice(storePrice, Number(variant.platform_markup ?? 0), mrp) : storePrice;
    if (!Number.isFinite(price) || price < 0) throw new AppError(409, 'INVALID_PRICE', 'This pack cannot be ordered right now.');
    if (item.expected_unit_price != null && item.expected_unit_price !== price) {
      throw new AppError(409, 'PRICE_CHANGED', 'A pack price has changed. Remove it and add it again to confirm the new price.');
    }
    const cutSize = item.cut_size ?? null;
    const needsCut = isChickenProduct({ name: product.name, category: product.category, cutOptionsEnabled: product.cut_options_enabled });
    if (needsCut && !cutSize && purpose === 'checkout') {
      throw new AppError(400, 'CUT_SIZE_REQUIRED', 'Choose small, medium or large pieces for your chicken.');
    }
    if (cutSize && !needsCut) {
      throw new AppError(400, 'CUT_SIZE_UNAVAILABLE', 'This product has no cut size options. Remove it and add it again.');
    }
    const serving = resolveServing(product.serving_options ?? [], item.serving ?? null);
    const variantId = variant?.id ?? null;
    const key = checkoutLineKey(product.id, variantId, cutSize, optionId, serving);
    const existing = lines.get(key);
    const quantity = item.quantity + (existing?.quantity ?? 0);
    if (quantity > 999) throw new AppError(400, 'INVALID_CART', 'The maximum quantity for one pack is 999.');
    lines.set(key, { product_id: product.id, variant_id: variantId, quantity, store_id: product.store_id,
      unit_price_at_order: price,
      store_unit_price: storePrice,
      unit_at_order: variant ? `${Number(variant.quantity)} ${variant.unit_type === 'l' ? 'L' : variant.unit_type}` : product.unit ?? '',
      variant_mrp_at_order: Math.max(price, Number(mrp ?? price)),
      cut_size: cutSize, option_id: optionId, serving, bulk: false,
      preorder_lead_days: product.preorder_enabled ? Number(product.preorder_lead_days ?? 1) : null,
      morning_slot: product.morning_slot === true,
      slot_delivery: product.slot_delivery === 'optional' || product.slot_delivery === 'required' ? product.slot_delivery : 'none' });
  }
  const priced = [...lines.values()];
  const flavourTotals = new Map<string, number>();
  for (const line of priced) if (line.option_id) flavourTotals.set(line.option_id, (flavourTotals.get(line.option_id) ?? 0) + line.quantity);
  for (const [optionId, quantity] of flavourTotals) {
    const option = products.flatMap(p => p.product_options ?? []).find(o => o.id === optionId);
    if (purpose === 'checkout' && option?.stock_quantity != null && quantity > option.stock_quantity) throw new AppError(409, 'STOCK_UNAVAILABLE', `Only ${option.stock_quantity} of this flavour available. Reduce the quantity.`);
  }
  if (purpose === 'checkout') assertPreorderCart(priced, catalogue);
  // Bulk is per product across its packs and cuts: 3 x 1 kg small + 2 x 1 kg
  // large is 5 kg of that chicken.
  const kgByProduct = new Map<string, number>();
  for (const line of priced) {
    const variant = catalogue.get(line.product_id)!.product_variants.find((v) => v.id === line.variant_id);
    kgByProduct.set(line.product_id, (kgByProduct.get(line.product_id) ?? 0) + line.quantity * packKg(variant));
  }
  for (const line of priced) {
    const threshold = Number(catalogue.get(line.product_id)!.bulk_min_kg ?? NaN);
    line.bulk = Number.isFinite(threshold) && threshold > 0 && (kgByProduct.get(line.product_id) ?? 0) >= threshold - 1e-9;
  }
  return priced;
}

// A cart is all pre-order (one shop, each product at its bulk minimum) or
// all instant; create_checkout_attempt enforces the same split.
function assertPreorderCart(priced: PricedCheckoutItem[], catalogue: Map<string, CheckoutProduct>) {
  const preorder = priced.filter((line) => line.preorder_lead_days != null);
  if (preorder.length === 0) return;
  if (preorder.length !== priced.length) {
    throw new AppError(409, 'PREORDER_MIXED', 'Pre-order items are checked out on their own. Order them separately from other items.');
  }
  if (new Set(priced.map((line) => line.store_id)).size > 1) {
    throw new AppError(409, 'PREORDER_MULTI_STORE', 'Pre-order from one shop at a time.');
  }
  const qty = new Map<string, number>();
  for (const line of priced) qty.set(line.product_id, (qty.get(line.product_id) ?? 0) + line.quantity);
  for (const [productId, count] of qty) {
    const min = Number(catalogue.get(productId)!.preorder_min_qty ?? 1);
    if (count < min) throw new AppError(409, 'PREORDER_BELOW_MINIMUM', `Pre-order at least ${min} of each item. Increase the quantity and try again.`);
  }
}

// Weight of one pack; packs sold by piece or volume never count toward bulk.
function packKg(variant: CheckoutVariant | undefined): number {
  if (variant?.unit_type === 'kg') return Number(variant.quantity);
  if (variant?.unit_type === 'g') return Number(variant.quantity) / 1000;
  return 0;
}

// One offered = applied; two = the customer must pick one of them. Same rule
// as snapshot_order_item_variant (migration 20261105150000).
export function resolveServing(offered: Serving[], picked: Serving | null): Serving | null {
  if (offered.length === 0) {
    if (picked) throw new AppError(400, 'SERVING_UNAVAILABLE', 'This product has no chilled option. Remove it and add it again.');
    return null;
  }
  if (!picked) {
    if (offered.length === 1) return offered[0]!;
    throw new AppError(400, 'SERVING_REQUIRED', 'Choose chilled or room temperature. Update the app if you cannot see the option.');
  }
  if (!offered.includes(picked)) throw new AppError(409, 'SERVING_UNAVAILABLE', 'That option is no longer offered. Remove it and add it again.');
  return picked;
}

export function checkoutLineKey(productId: string, variantId: string | null | undefined, cutSize: CutSize | null | undefined, optionId?: string | null, serving?: Serving | null): string {
  return `${productId}:${variantId ?? ''}${cutSize ? `:${cutSize}` : ''}${optionId ? `:o:${optionId}` : ''}${serving ? `:s:${serving}` : ''}`;
}

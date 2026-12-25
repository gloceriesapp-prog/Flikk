// The one place that says what a product costs, whether it can be bought and
// what must be chosen first. Display only: the server quotes the real amount.
import type { CartLine, Product, Variant } from '../types';
import { lineKey } from '../cart';
import { isChickenProduct } from '../../../../../../packages/product-options/chicken.cjs';

export const CUT_SIZES = ['small', 'medium', 'large'] as const;
export type CutSize = (typeof CUT_SIZES)[number];

export interface Selection {
  variantId?: string;
  optionId?: string;
  cut?: CutSize;
  serving?: string;
}

/** A flavour can have its own pack sizes; otherwise the product's apply. */
export function packsOf(product: Product, optionId?: string): Variant[] {
  return product.product_options?.find((o) => o.id === optionId)?.packs ?? product.product_variants;
}

export function variantOf(
  product: Product,
  variantId?: string,
  optionId?: string,
): Variant | undefined {
  const packs = packsOf(product, optionId);
  return packs.find((v) => v.id === variantId) ?? packs.find((v) => v.is_default) ?? packs[0];
}

export function pricingOf(product: Product, variant: Variant | undefined, optionId?: string) {
  const override = product.product_options?.find((o) => o.id === optionId)?.customer_prices?.[
    variant?.id ?? 'base'
  ];
  const price = Number(override?.price ?? variant?.price ?? product.price);
  const listed =
    override?.original_price ?? (variant ? variant.original_price : product.original_price);
  const mrp = listed != null && Number(listed) > price ? Number(listed) : null;
  const percent = mrp ? Math.round(((mrp - price) / mrp) * 100) : 0;
  return { price, mrp, discountPercent: percent > 0 ? percent : null };
}

export function unitOf(product: Product, variant: Variant | undefined): string {
  return variant ? `${variant.quantity} ${variant.unit_type}` : (product.unit ?? '');
}

export function isAvailable(
  product: Product,
  variant: Variant | undefined,
  optionId?: string,
): boolean {
  return (
    product.is_in_stock !== false &&
    product.stock_status !== 'out_of_stock' &&
    product.stock_tracking_enabled !== false &&
    (!product.stock_tracking_enabled ||
      (product.stock_quantity != null && product.stock_quantity > 0)) &&
    (!variant ||
      (variant.stock_quantity !== 0 &&
        !(packsOf(product, optionId).length > 1 && variant.stock_quantity == null)))
  );
}

/** A tile is sold out only when no pack can be bought. */
export function hasAvailablePack(product: Product): boolean {
  const flavours = product.product_options?.length
    ? product.product_options.filter((o) => o.is_available && o.stock_quantity !== 0).map((o) => o.id)
    : [undefined];
  return flavours.some((optionId) => {
    const packs = packsOf(product, optionId);
    return (packs.length ? packs : [undefined]).some((pack) =>
      isAvailable(product, pack, optionId),
    );
  });
}

export function needsCut(product: Product): boolean {
  return isChickenProduct({
    category: product.category,
    name: product.name,
    cutOptionsEnabled: product.cut_options_enabled,
  });
}

/** True when a cut, flavour or temperature must be picked before adding. */
export function needsChoice(product: Product): boolean {
  return (
    needsCut(product) ||
    (product.product_options?.length ?? 0) > 0 ||
    (product.serving_options?.length ?? 0) > 1
  );
}

/** What is still missing from the selection, or null when it can be added. */
export function missingChoice(product: Product, selection: Selection): string | null {
  const option = product.product_options?.find((o) => o.id === selection.optionId);
  if (needsCut(product) && !selection.cut) return 'Choose a piece size';
  if (product.product_options?.length && !option?.is_available) return 'Choose a flavour';
  if ((product.serving_options?.length ?? 0) > 1 && !selection.serving)
    return 'Choose a temperature';
  return null;
}

export function maxQuantity(product: Product, variant: Variant | undefined): number {
  return Math.min(999, variant?.stock_quantity ?? product.stock_quantity ?? 999);
}

export function cartLine(product: Product, selection: Selection = {}): CartLine {
  const variant = variantOf(product, selection.variantId, selection.optionId);
  const serving =
    selection.serving ??
    (product.serving_options?.length === 1 ? product.serving_options[0] : undefined);
  const line: CartLine = {
    key: '',
    product_id: product.id,
    store_id: product.store_id,
    name: product.name,
    image: product.image_url,
    unit: unitOf(product, variant),
    quantity: 1,
    price: pricingOf(product, variant, selection.optionId).price,
    mrp: pricingOf(product, variant, selection.optionId).mrp ?? undefined,
    shop: product.stores?.name,
    variant_id: variant?.id ?? null,
    ...(selection.cut ? { cut_size: selection.cut } : {}),
    ...(selection.optionId ? { option_id: selection.optionId } : {}),
    ...(serving ? { serving } : {}),
  };
  return { ...line, key: lineKey(line) };
}

export const formatRupees = (amount: number) =>
  `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

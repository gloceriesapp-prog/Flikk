import { isChickenProduct } from '../../../../packages/product-options/chicken.cjs';

// Check at interaction time too: persisted catalogue cards may predate the
// mapper that adds cutOptions to chicken categories.
export const requiresChickenCut = (product: { name?: string; cutOptions?: boolean; categoryLabel?: string }): boolean =>
  isChickenProduct({ name: product.name, category: product.categoryLabel, cutOptionsEnabled: product.cutOptions });

// Chicken piece size. Same price.
export type CutSize = 'small' | 'medium' | 'large';
export const CUT_SIZES: readonly CutSize[] = ['small', 'medium', 'large'];
export const CUT_SIZE_LABEL: Record<CutSize, string> = { small: 'Small pieces', medium: 'Medium pieces', large: 'Large pieces' };
// Retained for card callers: a cut must come from the customer's explicit
// picker selection, never an implicit default on a quick-add button.
export const quickAddCut = (_product: { cutOptions?: boolean }): CutSize | undefined => undefined;

// Drinks: chilled or room temperature (Product.servingOptions). Same price.
export type Serving = 'chilled' | 'room_temperature';
export const SERVINGS: readonly Serving[] = ['chilled', 'room_temperature'];
export const SERVING_LABEL: Record<Serving, string> = { chilled: 'Chilled', room_temperature: 'Room temperature' };
// Add opens the compact picker whenever a real purchase choice is required.
// The product body keeps its separate detail-page action.
export const requiresProductSelection = (product: { name?: string; cutOptions?: boolean; categoryLabel?: string; options?: unknown[]; variants?: { id: string }[]; sizeOptions?: string[]; servingOptions?: Serving[]; preorder?: unknown }): boolean =>
  requiresChickenCut(product) || (product.options?.length ?? 0) > 0 || new Set(product.variants?.map(variant => variant.id)).size > 1 ||
  new Set(product.sizeOptions?.map(label => label.trim().toLowerCase()).filter(Boolean)).size > 1 ||
  (product.servingOptions?.length ?? 0) > 1 || product.preorder != null;
// Compatibility for callers outside the shared card flow.
export const mustPickInDetail = requiresProductSelection;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A UI line key is never a product ID sent to the API. The same pack in two
// cut sizes, two flavours, or chilled and room temperature, is two lines.
export function cartLineId(productId: string, variantId?: string, cutSize?: CutSize, optionId?: string, serving?: Serving): string {
  const base = variantId ? `${productId}::${variantId}` : productId;
  return `${cutSize ? `${base}#${cutSize}` : base}${optionId ? `@${optionId}` : ''}${serving ? `!${serving}` : ''}`;
}

export function cartIdentity(item: { id: string; productId?: string; variantId?: string; cutSize?: CutSize; optionId?: string; serving?: Serving }) {
  const [legacyProductId, legacyVariantId] = item.id.split('!')[0]!.split('@')[0]!.split('#')[0]!.split('::');
  const productId = item.productId ?? legacyProductId;
  const variantId = item.variantId ?? legacyVariantId;
  // Persisted carts are untrusted: an unknown value is dropped, not sent.
  const cutSize = item.cutSize && CUT_SIZES.includes(item.cutSize) ? item.cutSize : undefined;
  const optionId = item.optionId && UUID.test(item.optionId) ? item.optionId : undefined;
  const serving = item.serving && SERVINGS.includes(item.serving) ? item.serving : undefined;
  return { productId, variantId, cutSize, optionId, serving, id: cartLineId(productId, variantId, cutSize, optionId, serving) };
}

export function checkoutItems(items: { id: string; productId?: string; variantId?: string; cutSize?: CutSize; optionId?: string; serving?: Serving; quantity: number; price?: number }[]) {
  return items.map((item) => {
    const { productId, variantId, cutSize, optionId, serving } = cartIdentity(item);
    if (variantId?.startsWith('preview-')) throw new Error('Remove the unavailable sample pack from your cart and choose a real pack.');
    return { product_id: productId, variant_id: variantId ?? null, quantity: item.quantity, expected_unit_price: item.price,
      ...(cutSize ? { cut_size: cutSize } : {}), ...(optionId ? { option_id: optionId } : {}), ...(serving ? { serving } : {}) };
  });
}

// Prices may legitimately change in a confirmed server quote; identify the
// purchased draft by real line identities and quantities, independent of price.
// The cart key a checkout attempt is saved with. Checkout writes it and payment
// recovery compares it before clearing a paid cart, so both must build it here.
export function attemptCartKey(items: Parameters<typeof checkoutItems>[0], promo: string | null | undefined, tip: number): string {
  return JSON.stringify({ items: checkoutItems(items), promo: promo ?? null, tip });
}

export function cartPurchaseSignature(items: { id: string; productId?: string; variantId?: string; cutSize?: CutSize; optionId?: string; serving?: Serving; quantity: number }[]): string {
  return JSON.stringify(items.map(item => ({ ...cartIdentity(item), quantity: item.quantity })).sort((a, b) => a.id.localeCompare(b.id)));
}

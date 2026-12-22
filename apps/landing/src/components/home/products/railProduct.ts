// What a compact home-rail card shows for a live catalogue product: the
// default pack's price, MRP and discount, whether it can be added, and whether
// it needs a choice first (chicken cut, flavour, temperature) that only the
// full shop card offers. Same rules as features/commerce/ProductCard.tsx; the
// server still quotes the real amount at checkout.

import type { Product, Variant } from '@/features/commerce/types';
import { isChickenProduct } from '../../../../../../packages/product-options/chicken.cjs';

export interface RailPricing {
  price: number;
  mrp: number | null;
  discountPercent: number | null;
}

export function railVariant(product: Product, variantId?: string): Variant | undefined {
  return (
    product.product_variants.find((v) => v.id === variantId) ??
    product.product_variants.find((v) => v.is_default) ??
    product.product_variants[0]
  );
}

export function railPricing(product: Product, variant: Variant | undefined): RailPricing {
  const price = Number(variant?.price ?? product.price);
  const rawMrp = variant ? variant.original_price : product.original_price;
  const mrp = rawMrp != null && Number(rawMrp) > price ? Number(rawMrp) : null;
  const discountPercent = mrp ? Math.round(((mrp - price) / mrp) * 100) : null;
  return { price, mrp, discountPercent: discountPercent && discountPercent > 0 ? discountPercent : null };
}

export function railUnit(product: Product, variant: Variant | undefined): string {
  return variant ? `${variant.quantity} ${variant.unit_type}` : (product.unit ?? '');
}

export function railAvailable(product: Product, variant: Variant | undefined): boolean {
  return (
    product.is_in_stock !== false &&
    product.stock_status !== 'out_of_stock' &&
    product.stock_tracking_enabled !== false &&
    (!product.stock_tracking_enabled || (product.stock_quantity != null && product.stock_quantity > 0)) &&
    (!variant ||
      (variant.stock_quantity !== 0 && !(product.product_variants.length > 1 && variant.stock_quantity == null)))
  );
}

// A cut, flavour or temperature must be picked before it can go in the cart.
export function railNeedsChoice(product: Product): boolean {
  const chicken = isChickenProduct({
    category: product.category,
    name: product.name,
    cutOptionsEnabled: product.cut_options_enabled,
  });
  return chicken || (product.product_options?.length ?? 0) > 0 || (product.serving_options?.length ?? 0) > 1;
}

export const formatRupees = (amount: number) =>
  `₹${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;

import { isMeatProduct } from '../../../packages/product-options/meatDelivery.cjs';

type Items = readonly { products?: { name?: string | null; category?: string | null } | null }[] | null | undefined;

// Does this shop order hold meat or fish (cut after ordering)? Same rule as
// public.is_meat_delivery_product, which the database uses for timing.
export function hasMeat(items: Items): boolean {
  return (items ?? []).some(item => !!item.products && isMeatProduct({ category: item.products.category ?? '', name: item.products.name ?? '' }));
}

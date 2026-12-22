import type { Product } from './types';

export function merchandisingBadge(tag?: string): string | undefined {
  const normalized = tag?.trim().toLowerCase();
  return normalized === 'best seller' || normalized === 'bestseller' ? 'BEST SELLER' : undefined;
}

// Temporary, section-only artwork requested for one onion card. Do not
// mutate catalogue records or apply this automatically to other products.
export function withOnionBadgePreview(products: Product[], title?: string): Product[] {
  if (!__DEV__) return products;
  if (!/^everyday needs$/i.test(title?.trim() ?? ''))
    return products;
  const index = products.findIndex(
    (product) =>
      /\bonions?\b/i.test(product.name) &&
      !/\b(powder|pickle|soup|chips|paste)\b/i.test(product.name),
  );
  if (index < 0 || products[index].freshnessTag?.trim()) return products;
  return products.map((product, i) =>
    i === index ? { ...product, freshnessTag: 'Best Seller' } : product,
  );
}

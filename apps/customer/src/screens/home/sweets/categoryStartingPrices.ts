import type { Product } from '../products/types';
import {
  matchesSweetsCategory,
  SWEETS_CATEGORIES,
  type SweetsCategoryId,
} from './sweetsCategories';

// Use real purchasable pack prices, independent of the selected category.
export function categoryStartingPrices(
  products: readonly Pick<Product, 'name' | 'price' | 'variants' | 'isAvailable' | 'availableQuantity'>[],
): Partial<Record<SweetsCategoryId, number>> {
  const result: Partial<Record<SweetsCategoryId, number>> = {};
  for (const product of products) {
    if (product.isAvailable === false || product.availableQuantity === 0) continue;
    const prices = product.variants?.length
      ? product.variants
          .filter((pack) => pack.isAvailable !== false && pack.availableQuantity !== 0)
          .map((pack) => pack.price)
      : [product.price];
    const validPrices = prices.filter((price) => Number.isFinite(price) && price > 0);
    if (!validPrices.length) continue;
    const minimum = Math.min(...validPrices);
    for (const category of SWEETS_CATEGORIES) {
      if (matchesSweetsCategory(category.id, product.name)) {
        result[category.id] = Math.min(result[category.id] ?? Infinity, minimum);
      }
    }
  }
  return result;
}

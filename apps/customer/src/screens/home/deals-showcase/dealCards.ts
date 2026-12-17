import type { Product } from '../products/types';
import { MAX_DEAL_CARDS } from './dealsShowcaseLayout';

export interface DealCardItem { key: string; product: Product; percentOff: number; tagline: string }

const percentOff = (product: Product) =>
  product.originalPrice && product.originalPrice > product.price ? Math.round((1 - product.price / product.originalPrice) * 100) : 0;

// The biggest real discounts that have a photo, largest first. A product with
// no saving or no photo never shows here.
export function dealCardItems(products: Product[]): DealCardItem[] {
  return products
    .filter(product => product.imageUrl && product.isAvailable !== false && percentOff(product) > 0)
    .map(product => ({ key: product.id, product, percentOff: percentOff(product), tagline: `${percentOff(product)}% OFF · NOW ₹${product.price}` }))
    .sort((a, b) => b.percentOff - a.percentOff)
    .slice(0, MAX_DEAL_CARDS);
}

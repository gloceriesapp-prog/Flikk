import { productAvailability } from '../../../utils/productAvailability';
import type { Product } from '../../home/products/types';

// Follow the shared catalogue availability contract, including legacy records.
// Checkout still revalidates stock before accepting an order.
export function recommendationInStock(product: Product): boolean {
  if (!productAvailability(product).isAvailable || product.unavailableReason) return false;
  if (product.availableQuantity != null && product.availableQuantity <= 0) return false;
  if (product.totalAvailableQuantity != null && product.totalAvailableQuantity <= 0) return false;
  if (product.options?.length && !product.options.some(option => option.isAvailable && (option.availableQuantity == null || option.availableQuantity > 0))) return false;
  if (product.variants?.length && !product.variants.some(variant => variant.isAvailable !== false && (variant.availableQuantity == null || variant.availableQuantity > 0))) return false;
  return true;
}

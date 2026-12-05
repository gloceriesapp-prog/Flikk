import { customerUnitPrice, sellingPrice } from '@/lib/productValidation';
import type { Product } from '@/lib/types';

// Same primary pack and pricing policy as inventory and customer checkout.
export function heroProductPrices(product: Product) {
  const primary = product.variants[0];
  const mrp = primary?.originalPrice ?? product.originalPrice ?? null;
  const storePrice = sellingPrice(primary?.price ?? product.price, mrp);
  const price = customerUnitPrice(storePrice, primary?.platformMarkup, mrp);
  return { storePrice, price, mrp, discountMrp: mrp != null && mrp > price ? mrp : null };
}

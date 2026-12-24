import { flavourPrice, productForOption } from '../FlavourPicker/flavourPricing';
import type { Product, ProductOption } from '../../screens/home/products/types';

// UI-only identity. Never sent as option_id: the original product is the
// existing base cart line, and added flavours keep their real database IDs.
export const MAIN_PRODUCT_CHOICE = 'main-product';
export function flavourChoices(product: Product): ProductOption[] {
  if (!product.options?.length) return [];
  return [{ id: MAIN_PRODUCT_CHOICE, name: product.name, imageUrl: product.imageUrl,
    imageUrls: product.imageUrls, isAvailable: product.isAvailable !== false && !product.mainSoldOut }, ...product.options];
}
export function flavourPhotos(product: Product, selectedId: string): string[] {
  const option = product.options?.find((item) => item.id === selectedId);
  if (option?.imageUrls?.length) return option.imageUrls;
  if (option?.imageUrl) return [option.imageUrl];
  return product.imageUrls?.length ? product.imageUrls : product.imageUrl ? [product.imageUrl] : [];
}

export function initialFlavourChoice(product: Product): string {
  if (product.options?.some((option) => option.id === product.initialOptionId)) return product.initialOptionId!;
  return (product.mainSoldOut && product.options?.find((option) => option.isAvailable)?.id) || MAIN_PRODUCT_CHOICE;
}
// Search cards show the matched flavour, but the detail page retains the
// original product and its full choice list. Cart IDs always use the original.
export function searchProductDisplay(product: Product): Product {
  const option = product.options?.find((item) => item.id === product.initialOptionId);
  if (!option) return product;
  const sold = productForOption(product, option);
  return { ...sold, ...flavourPrice(sold, option), availableQuantity: option.availableQuantity == null ? sold.availableQuantity : Math.min(sold.availableQuantity ?? option.availableQuantity, option.availableQuantity), name: option.name, imageUrl: option.imageUrl ?? product.imageUrl,
    imageUrls: flavourPhotos(product, option.id) };
}

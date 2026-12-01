import type { ApiProduct } from '../../../api/products';
import { hasContentSelection, selectContentProducts, type HomeContentSection } from './contracts';

// Called only for the next few rows, not for every configured section.
// Match the actual tile/product selection; do not warm unrelated inventory.
export function sectionPreviewImages(section: HomeContentSection, products: ApiProduct[]): (string | undefined)[] {
  const urls: (string | undefined)[] = [section.imageUrl || undefined];
  if (section.kind === 'categories') {
    for (const item of section.items.filter(item => item.enabled).slice(0, Math.min(section.limit, 8))) {
      urls.push(item.imageUrl || (hasContentSelection(item.selection)
        ? selectContentProducts(products, item.selection).find(product => product.image_url)?.image_url ?? undefined
        : undefined));
    }
  } else if ((section.kind === 'products' || section.kind === 'hero') && section.showProductImages !== false) {
    urls.push(...selectContentProducts(products, section.selection, Math.min(section.limit, 8)).map(product => product.image_url || undefined));
  }
  return urls;
}

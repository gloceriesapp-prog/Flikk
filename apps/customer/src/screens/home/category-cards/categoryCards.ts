import type { RemoteCategorySection } from '../../../components/CategorySections/useCategorySections';
import { MAX_CATEGORY_CARDS } from './categoryCardLayout';

export interface CategoryCardItem { id: string; name: string; imageUrl: string }

// Categories shown on Home that have a photo, in admin order, once per name
// (some catalogues repeat a name across sections), capped for one row.
export function categoryCardItems(sections: RemoteCategorySection[] | undefined): CategoryCardItem[] {
  const seen = new Set<string>();
  const items: CategoryCardItem[] = [];
  for (const category of (sections ?? []).filter(section => section.showOnHome !== false).flatMap(section => section.categories)) {
    const key = category.name.trim().toLowerCase();
    if (!category.imageUrl || category.showOnHome === false || seen.has(key)) continue;
    seen.add(key);
    items.push({ id: category.id, name: category.name, imageUrl: category.imageUrl });
    if (items.length >= MAX_CATEGORY_CARDS) break;
  }
  return items;
}

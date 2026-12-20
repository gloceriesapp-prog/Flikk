import type { RemoteCategorySection } from '../../../../components/CategorySections/useCategorySections';
import type { DetailSubCategory } from '../../../category-detail/types';

export interface GroceryCategory { id: string; name: string; imageUrl?: string }
export interface GroceryCard { id: string; title: string; count?: number; imageUrl?: string }

// Grocery = every category the server lists outside Fresh that is shown on
// Home: the catalogue pages on the grouped backend, the original categories
// on an older one. Either way each id opens its own category page.
export function groceryCategories(sections: RemoteCategorySection[] | undefined): GroceryCategory[] {
  return (sections ?? []).filter(section => section.name !== 'Fresh' && section.showOnHome)
    .flatMap(section => section.categories.filter(category => category.showOnHome));
}

// A card from the category's sidebar rows. The count is the delivery area's
// item total, or undefined while loading or when the server sends no counts;
// a category with no rows at all has nothing to open (count 0, hidden).
export function groceryCard(category: GroceryCategory, rows: DetailSubCategory[] | undefined): GroceryCard {
  const card = { id: category.id, title: category.name, imageUrl: category.imageUrl };
  if (!rows) return card;
  if (!rows.length) return { ...card, count: 0 };
  const counted = rows.some(row => row.itemCount !== undefined);
  return {
    ...card,
    title: rows[0]?.pageLabel || category.name,
    count: counted ? rows.reduce((sum, row) => sum + (row.itemCount ?? 0), 0) : undefined,
    imageUrl: rows[0]?.pageImageUrl || category.imageUrl || rows.find(row => row.itemCount !== 0 && row.imageUrl)?.imageUrl,
  };
}

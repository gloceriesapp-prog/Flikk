import { CATEGORY_PAGES } from '../../../../../../../packages/category-navigation/pages.cjs';
import type { DetailSubCategory } from '../../../category-detail/types';

// Grocery = every shared catalogue page outside Fresh (Kitchen Staples,
// Snacks & Drinks), in catalogue order. Each opens its own category page.
export const GROCERY_PAGES: { id: string; name: string }[] = CATEGORY_PAGES.filter(page => page.section !== 'Fresh');

export interface GroceryCard { id: string; title: string; count?: number; imageUrl?: string }

// A page's card from its sidebar rows: admin's page name and artwork when
// set, the item count for the delivery area (undefined until loaded), and
// the first group photo when the page has no artwork.
export function groceryCard(page: { id: string; name: string }, rows: DetailSubCategory[] | undefined): GroceryCard {
  if (!rows) return { id: page.id, title: page.name };
  return {
    id: page.id,
    title: rows[0]?.pageLabel || page.name,
    count: rows.reduce((sum, row) => sum + (row.itemCount ?? 0), 0),
    imageUrl: rows[0]?.pageImageUrl || rows.find(row => row.itemCount && row.imageUrl)?.imageUrl,
  };
}

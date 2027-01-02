import { CATEGORY_PAGES } from '../../../../../../packages/category-navigation/pages.cjs';
import type { DetailSubCategory } from '../../category-detail/types';
import type { FreshProduceMode } from './freshProduceSections';

// The Fresh cards that open a catalogue page, the way Meat's cards do. Village
// Fresh is not one of them: it is the list admin curates.
export type FreshGroupKey = Exclude<FreshProduceMode, 'village'>;

const PAGE = CATEGORY_PAGES.find(page => page.name === 'Fruits & Veg')!;
const PARTS: Record<FreshGroupKey, string[]> = {
  everyday: ['Vegetables', 'Gourds', 'Roots', 'Leafy Greens', 'Daily Needs'],
  fruits: ['Fruits'],
};
export const FRESH_GROUP_KEYS: FreshGroupKey[] = ['everyday', 'fruits'];
export const FRESH_PAGE_ID = PAGE.id;
/** The section a Village Fresh card opens when admin has not moved it elsewhere. */
export const VILLAGE_SECTION_ID = 'home-grown-nearby';

// The card's sidebar, in card order, from the fetched page sidebar. A part
// with no products in the delivery area is left out.
export function freshGroupSidebar(key: FreshGroupKey, rows: DetailSubCategory[]): DetailSubCategory[] {
  const ids = PARTS[key].map(name => PAGE.groups.find(group => group.name === name)?.id);
  return ids.flatMap(id => rows.filter(row => row.id === id && (row.itemCount ?? 1) > 0));
}

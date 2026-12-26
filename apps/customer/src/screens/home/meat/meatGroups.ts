import { CATEGORY_PAGES } from '../../../../../../packages/category-navigation/pages.cjs';
import type { DetailSubCategory } from '../../category-detail/types';

export type MeatGroupKey = 'fish' | 'chicken' | 'masalas';

// Each Meat tile is a set of the shared catalogue groups
// (packages/category-navigation), so its count and its page match the
// server's own grouping: [page, group] by their stable default names.
const PARTS: Record<MeatGroupKey, [page: string, group: string][]> = {
  fish: [['Meat & Fish', 'Fish'], ['Meat & Fish', 'Prawns & Crab']],
  chicken: [['Meat & Fish', 'Chicken'], ['Meat & Fish', 'Nati Kori'], ['Dairy & Eggs', 'Eggs']],
  masalas: [['Oil & Masala', 'Fish Masala']],
};

export const MEAT_GROUPS: { key: MeatGroupKey; title: string }[] = [
  { key: 'fish', title: 'Fish & Seafood' },
  { key: 'chicken', title: 'Chicken & Eggs' },
  { key: 'masalas', title: 'Masalas' },
];

// Subcategories with a card of their own on the Meat tab.
export const MEAT_EXTRAS: [page: string, group: string][] = [['Meat & Fish', 'Prawns & Crab'], ['Meat & Fish', 'Nati Kori']];

function groupIds(key: MeatGroupKey) {
  return PARTS[key].map(([pageName, groupName]) =>
    CATEGORY_PAGES.find(page => page.name === pageName)?.groups.find(group => group.name === groupName)?.id);
}

// The catalogue pages whose sidebars hold every part, fetched once each.
export const MEAT_PAGE_IDS = [...new Set(Object.values(PARTS).flat().map(([pageName]) =>
  CATEGORY_PAGES.find(page => page.name === pageName)!.id))];

// The tile's sidebar, in tile order, from the fetched page sidebars. A part
// with no products in the delivery area is left out.
export function meatGroupSidebar(key: MeatGroupKey, rows: DetailSubCategory[]): DetailSubCategory[] {
  return groupIds(key).flatMap(id => rows.filter(row => row.id === id && (row.itemCount ?? 1) > 0));
}

export function meatGroupCount(sidebar: DetailSubCategory[]) {
  return sidebar.reduce((sum, row) => sum + (row.itemCount ?? 0), 0);
}

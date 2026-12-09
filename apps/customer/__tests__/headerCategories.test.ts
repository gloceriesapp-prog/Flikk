import { ALL_TAB, SWEETS_TAB, buildHeaderCategories } from '../src/screens/home/data/categoryTabs';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
const tab = (id: string, name: string, label?: string): RemoteHomeTab => ({ id, name, label, tiles: [], banners: [] });

it('keeps All and managed tabs in order, replacing the built-in pre-order slot with Sweets', () => {
  expect(buildHeaderCategories([tab('grocery', 'Groceries'), tab('fresh', 'Fresh')]).map(item => item.id))
    .toEqual([ALL_TAB.id, 'grocery', 'fresh', SWEETS_TAB.id]);
});
it('reuses a managed Sweets destination instead of creating a duplicate', () => {
  const categories = buildHeaderCategories([tab('managed-sweets', 'Sweets'), tab('fresh', 'Fresh')]);
  expect(categories.filter(item => item.label === 'Sweets')).toEqual([expect.objectContaining({ id: 'managed-sweets' })]);
  expect(categories.some(item => item.id === SWEETS_TAB.id)).toBe(false);
});
it('removes pre-order aliases and labels from the top row only', () => {
  const categories = buildHeaderCategories([tab('preorder', 'Booking'), tab('old', 'Pre-order'), tab('alias', 'Booking', 'Pre order'), tab('sweets', 'Sweets')]);
  expect(categories.map(item => item.id)).toEqual([ALL_TAB.id, 'sweets']);
});

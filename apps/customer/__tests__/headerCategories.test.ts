import { ALL_TAB, SWEETS_TAB, buildHeaderCategories, buildHomeCategories } from '../src/screens/home/data/categoryTabs';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
const tab = (id: string, name: string, label?: string): RemoteHomeTab => ({ id, name, label, tiles: [], banners: [] });

it('hides Christmas, Udupi and Sweets in both shortcut layouts without deleting source tabs', () => {
  const tabs = [tab('fresh', 'Fresh'), tab('season', 'Festivals', 'Christmas'),
    { ...tab('regional', 'Regional'), contentKey: 'regional' as const }, tab('sweet', 'Sweets'), tab('meat', 'Meat')];
  for (const build of [buildHeaderCategories, buildHomeCategories]) {
    expect(build(tabs).map(item => item.id)).toEqual([ALL_TAB.id, 'fresh', 'meat']);
  }
  expect(tabs).toHaveLength(5);
});

it('keeps All and visible managed tabs in order', () => {
  expect(buildHeaderCategories([tab('grocery', 'Groceries'), tab('fresh', 'Fresh')]).map(item => item.id))
    .toEqual([ALL_TAB.id, 'grocery', 'fresh']);
});
it('hides managed and fallback Sweets shortcuts', () => {
  const categories = buildHeaderCategories([tab('managed-sweets', 'Sweets'), tab('fresh', 'Fresh')]);
  expect(categories.filter(item => item.label === 'Sweets')).toEqual([]);
  expect(categories.some(item => item.id === SWEETS_TAB.id)).toBe(false);
});
it('removes pre-order aliases and labels from the top row only', () => {
  const categories = buildHeaderCategories([tab('preorder', 'Booking'), tab('old', 'Pre-order'), tab('alias', 'Booking', 'Pre order'), tab('sweets', 'Sweets')]);
  expect(categories.map(item => item.id)).toEqual([ALL_TAB.id]);
});

import { ALL_TAB, buildHeaderCategories, buildHomeCategories } from '../src/screens/home/data/categoryTabs';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
const tab = (id: string, name: string, visible: boolean | null = null, order: number | null = null): RemoteHomeTab =>
  ({ id, name, tiles: [], banners: [], quickCategory: { visible, order, configured: false } });

it('shows exactly what admin has switched on, whatever the name', () => {
  const tabs = [tab('fresh', 'Fresh'), tab('season', 'Christmas', true), tab('regional', 'Udupi', false), tab('sweet', 'Sweets', true)];
  for (const build of [buildHeaderCategories, buildHomeCategories]) {
    expect(build(tabs).map(item => item.id)).toEqual([ALL_TAB.id, 'fresh', 'season', 'sweet']);
  }
  expect(tabs).toHaveLength(4);
});
it('follows the admin order', () => {
  const tabs = [tab('b', 'Meat', true, 1), tab('a', 'Grocery', true, 0)];
  expect(buildHeaderCategories(tabs).map(item => item.id)).toEqual([ALL_TAB.id, 'a', 'b']);
});
it('adds no category of its own', () => {
  expect(buildHeaderCategories([tab('fresh', 'Fresh')]).map(item => item.label)).toEqual(['All', 'Fresh']);
});
it('removes pre-order aliases and labels from the top row only', () => {
  const categories = buildHeaderCategories([tab('preorder', 'Booking'), tab('old', 'Pre-order'), { ...tab('alias', 'Booking'), label: 'Pre order' }]);
  expect(categories.map(item => item.id)).toEqual([ALL_TAB.id]);
});

import { isUdupiTab, withUdupiQuickCategory } from '../src/screens/home/data/udupiTab';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
import type { HomeContentRecord } from '../src/screens/home/content/contracts';

const tab = (id: string, name: string): RemoteHomeTab => ({ id, name, tiles: [], banners: [] });
it('adds Udupi without a managed tab so the old regional destination stays reachable', () => {
  const original = [tab('fresh', 'Fresh')];
  const tabs = withUdupiQuickCategory(original);
  expect(tabs.map(t => t.name)).toEqual(['Fresh', 'Udupi']);
  expect(tabs[1]).toMatchObject({ id: 'builtin-udupi', contentKey: 'regional' });
  expect(original).toHaveLength(1);
});
it('keeps existing Udupi IDs, artwork, banners and content instead of adding another tab', () => {
  const udupi = { ...tab('admin-id', 'Udupi'), imageUrl: 'icon.webp', headerImageUrl: 'banner.webp', contentKey: 'regional' as const };
  const tabs = withUdupiQuickCategory([tab('fresh', 'Fresh'), udupi]);
  expect(tabs).toHaveLength(2);
  expect(tabs[1]).toEqual({ ...udupi, label: 'Udupi' });
});
it('uses the existing regional content identity even after Admin renames the tab', () => {
  const regional = { ...tab('real-regional', 'Regional'), contentKey: 'regional' as const };
  expect(withUdupiQuickCategory([regional])[0]).toMatchObject({ id: 'real-regional', label: 'Udupi' });
  expect(isUdupiTab({ ...regional, name: 'Namma favourites' })).toBe(true);
  expect(isUdupiTab(tab('g', 'Grocery'))).toBe(false);
});
it('honours Admin disabling regional content', () => {
  const content = [{ tabKey: 'regional', content: { enabled: false } }] as HomeContentRecord[];
  expect(withUdupiQuickCategory([tab('fresh', 'Fresh')], content)).toHaveLength(1);
});

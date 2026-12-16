import { mergeManagedTabs } from '../src/screens/home/content/mergeTabs';
import { DEFAULT_CONTENT, type HomeContentRecord } from '../src/screens/home/content/contracts';

const tab = { id: 'sweets-id', name: 'Sweets', imageUrl: 'https://images.gloceries.com/icon.webp', tiles: [], banners: [{ id: 'banner', imageUrl: 'https://images.gloceries.com/legacy.webp' }] };
const record: HomeContentRecord = {
  tabKey: 'custom-sweets-id', homeTabId: tab.id, revision: 1,
  updatedAt: '2026-12-08T00:00:00Z',
  content: { ...DEFAULT_CONTENT.fresh, enabled: true, tabTitle: 'Sweets', headerImageUrl: 'https://images.gloceries.com/sweets-header.webp' },
};
it('keeps the Sweets template while applying its published header image', () => {
  const [result] = mergeManagedTabs([tab], [record]);
  expect(result.contentKey).toBeUndefined();
  expect(result.name).toBe('Sweets');
  expect(result.headerImageUrl).toBe(record.content.headerImageUrl);
  expect(result.imageUrl).toBe(tab.imageUrl);
  expect(result.banners).toBe(tab.banners);
});
it('keeps generic custom pages and their artwork working', () => {
  const [result] = mergeManagedTabs([{ ...tab, name: 'New collection' }], [record]);
  expect(result.contentKey).toBe(record.tabKey);
  expect(result.headerImageUrl).toBe(record.content.headerImageUrl);
});
it('still respects an explicitly disabled Sweets tab', () => {
  expect(mergeManagedTabs([tab], [{ ...record, content: { ...record.content, enabled: false } }])).toEqual([]);
});

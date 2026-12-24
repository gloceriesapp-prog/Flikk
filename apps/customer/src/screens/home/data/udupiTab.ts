import type { RemoteHomeTab } from './useHomeTabs';
import type { HomeContentRecord } from '../content/contracts';

// Regional content keeps its stable Admin identity when its title is edited.
export function isUdupiTab(tab: { name: string; label?: string; contentKey?: string }) {
  return tab.contentKey === 'regional' || [tab.name, tab.label].some(name => name?.trim().toLowerCase() === 'udupi');
}

// The old switch could open regional content without a home_tabs row. Retain
// that destination as a quick category, preferring the existing Admin tab.
export function withUdupiQuickCategory(tabs: RemoteHomeTab[], content?: HomeContentRecord[]): RemoteHomeTab[] {
  const existing = tabs.find(isUdupiTab);
  if (existing) return tabs.map(tab => tab.id === existing.id && ['regional', 'udupi'].includes((tab.label ?? tab.name).trim().toLowerCase())
    ? { ...tab, label: 'Udupi' } : tab);
  if (content?.some(record => record.tabKey === 'regional' && !record.content.enabled)) return tabs;
  return [...tabs, { id: 'builtin-udupi', name: 'Udupi', label: 'Udupi', contentKey: 'regional', tiles: [], banners: [] }];
}

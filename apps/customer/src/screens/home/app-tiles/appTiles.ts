import type { RemoteHomeTab } from '../data/useHomeTabs';

// The tiles across the top of the Home header: our sections as small "apps".
export type AppTileId = 'gloceries' | 'udupi' | 'fresh' | 'meat' | 'preorder';
export interface AppTileItem { id: AppTileId; label: string; tabId?: string }

export const APP_TILE = { size: 78, radius: 20, gap: 10, inset: 16, surface: '#FDEDEC' } as const;

// Fresh and Meat appear only while their Home tab exists (they open it).
export function appTileItems(tabs: RemoteHomeTab[]): AppTileItem[] {
  const tab = (key: string) => tabs.find(item => item.contentKey === key);
  const items: (AppTileItem | null)[] = [
    { id: 'gloceries', label: 'Gloceries' },
    { id: 'udupi', label: 'Udupi Specials' },
    tab('fresh') ? { id: 'fresh', label: 'Gloceries Fresh', tabId: tab('fresh')!.id } : null,
    tab('meat') ? { id: 'meat', label: 'Gloceries Meat', tabId: tab('meat')!.id } : null,
    { id: 'preorder', label: 'Pre-order' },
  ];
  return items.filter((item): item is AppTileItem => item !== null);
}

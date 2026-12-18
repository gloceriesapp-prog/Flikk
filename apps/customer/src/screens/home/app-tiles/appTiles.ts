import type { RemoteHomeTab } from '../data/useHomeTabs';

// The tiles across the top of the Home header. Each one changes what Home
// shows below, in place (no new screen):
//   glo-now  normal Home            meat     the Meat tab
//   puja     Mallige & Puja items   preorder pre-order catalogue
//   send     pick & drop (coming soon)
export type AppTileId = 'glo-now' | 'meat' | 'puja' | 'preorder' | 'send';
// Tiles that replace Home's feed with their own view.
export type TileView = 'puja' | 'preorder' | 'send';
export interface AppTileItem { id: AppTileId; label: string; tabId?: string }

// App-icon look: squircle corners, a soft blush face lighter at the top, and a
// small drop shadow off the header. The picked tile turns white with a dark ring.
export const APP_TILE = {
  size: 80, radius: 24, gap: 10, inset: 16,
  face: ['#FFF6F5', '#F8E1DF'], picked: ['#FFFFFF', '#FFFFFF'], special: ['#FFF27A', '#FFD414'],
} as const;

export const isTileView = (id: AppTileId): id is TileView => id === 'puja' || id === 'preorder' || id === 'send';

// Meat & Seafood appears only while the Meat tab exists (it shows that tab).
export function appTileItems(tabs: RemoteHomeTab[]): AppTileItem[] {
  const meat = tabs.find(item => item.contentKey === 'meat');
  const items: (AppTileItem | null)[] = [
    { id: 'glo-now', label: 'Glo Now' },
    meat ? { id: 'meat', label: 'Meat & Seafood', tabId: meat.id } : null,
    { id: 'puja', label: 'Mallige & Puja' },
    { id: 'preorder', label: 'Pre order' },
    { id: 'send', label: 'Send, pick and drop' },
  ];
  return items.filter((item): item is AppTileItem => item !== null);
}

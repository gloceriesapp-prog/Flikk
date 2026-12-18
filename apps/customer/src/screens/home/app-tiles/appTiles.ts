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

// App-icon look: squircle corners, a soft white face, a small drop shadow.
// The picked tile fills with its own colour (light to deep) inside a white
// ring and its wordmark turns white; Send is always the yellow badge.
export const APP_TILE = {
  size: 80, radius: 24, gap: 10, inset: 16,
  face: ['#FFFFFF', '#F7F2F1'], special: ['#FFF27A', '#FFD414'],
} as const;
export const TILE_FILL: Record<Exclude<AppTileId, 'send'>, readonly [string, string]> = {
  'glo-now': ['#E8463F', '#C41D17'],
  meat: ['#A63446', '#7A1C29'],
  puja: ['#D24D86', '#A82A62'],
  preorder: ['#1E8BA6', '#0B6A80'],
};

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

import type { RemoteHomeTab } from '../data/useHomeTabs';
import { APP_TILE_PALETTES } from './appTilePalettes';

// The tiles across the top of the Home header. Each one changes what Home
// shows below, in place (no new screen):
//   glo-now  normal Home            meat     the Meat tab
//   puja     Mallige & Puja items   preorder pre-order catalogue
//   send     pick & drop (coming soon)
export type AppTileId = 'glo-now' | 'meat' | 'puja' | 'preorder' | 'send';
// Tiles that replace Home's feed with their own view.
export type TileView = 'puja' | 'preorder' | 'send';
export interface AppTileItem { id: AppTileId; label: string; tabId?: string }

// Android reference proportions: 72 dp fallback, 8 dp gaps, plain white
// inactive faces. Responsive sizing below retains the fifth-card preview.
// Selection changes colour, never dimensions or position.
export const APP_TILE = {
  size: 72, radius: 20, gap: 8, inset: 16,
  face: ['#FFFFFF', '#FFFFFF'],
} as const;

// Four complete cards plus a 20% preview of the fifth. Count the leading
// inset and all four gaps; trailing content padding is beyond the viewport.
export function appTileSize(viewportWidth: number, count: number): number {
  if (!Number.isFinite(viewportWidth) || viewportWidth <= 0 || count <= 0) return APP_TILE.size;
  const overflowing = count > 4;
  const gaps = overflowing ? 4 : count - 1;
  const insets = APP_TILE.inset * (overflowing ? 1 : 2);
  return Math.max(48, Math.floor((viewportWidth - insets - gaps * APP_TILE.gap) / (overflowing ? 4.2 : count)));
}
export const TILE_FILL: Record<Exclude<AppTileId, 'send'>, readonly [string, string]> = {
  'glo-now': APP_TILE_PALETTES['glo-now'].selected,
  meat: APP_TILE_PALETTES.meat.selected,
  puja: APP_TILE_PALETTES.puja.selected,
  preorder: APP_TILE_PALETTES.preorder.selected,
};

export const isTileView = (id: AppTileId): id is TileView => id === 'puja' || id === 'preorder' || id === 'send';

// Meat & Seafood appears only while the Meat tab exists (it shows that tab).
export function appTileItems(tabs: RemoteHomeTab[]): AppTileItem[] {
  const meat = tabs.find(item => item.contentKey === 'meat');
  const items: (AppTileItem | null)[] = [
    { id: 'glo-now', label: 'Glo Now' },
    meat ? { id: 'meat', label: 'Meat, Seafood and Poultry', tabId: meat.id } : null,
    { id: 'puja', label: 'Pooja & Flowers' },
    { id: 'preorder', label: 'Pre order' },
    { id: 'send', label: 'Send, pick and drop' },
  ];
  return items.filter((item): item is AppTileItem => item !== null);
}

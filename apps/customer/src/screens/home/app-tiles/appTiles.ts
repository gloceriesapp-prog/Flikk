import type { RemoteHomeTab } from '../data/useHomeTabs';
import { DEFAULT_VERTICALS, type VerticalConfig } from '../../../../../../packages/home-content/verticals.js';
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

// Tiles temporarily hidden on Home regardless of remote /home/verticals
// response until the backend redeploy catches up. Products stay in the catalogue.
const HIDDEN_TILES: ReadonlySet<string> = new Set(['puja']);

// Driven by the unified vertical config (backend GET /home/verticals with
// bundled DEFAULT_VERTICALS for instant cold start). A vertical linked to a
// Home tab (e.g. Meat & Seafood -> 'meat') appears only while that tab exists.
export function appTileItems(tabs: RemoteHomeTab[], verticals: readonly VerticalConfig[] = DEFAULT_VERTICALS): AppTileItem[] {
  const items: AppTileItem[] = [];
  for (const vertical of verticals) {
    if (!vertical.enabled || HIDDEN_TILES.has(vertical.id)) continue;
    const key = vertical.categories.linkedContentKey;
    if (key) {
      const matched = tabs.find(item => item.contentKey === key);
      if (!matched) continue;
      items.push({ id: vertical.id, label: vertical.label, tabId: matched.id });
    } else {
      items.push({ id: vertical.id, label: vertical.label });
    }
  }
  return items;
}

import type { AppTileId } from './appTiles';

// One colour family per destination: the header, selected tile, light card
// surfaces and actions stay related without changing the content or routing.
interface TilePalette {
  header: string;
  card: string;
  accent: string;
  ink: string;
  selected: readonly [string, string];
}
export const APP_TILE_PALETTES = {
  'glo-now': { header: '#D72620', card: '#FFF0E8', accent: '#D72620', ink: '#4A1F18', selected: ['#EA5145', '#C9241E'] },
  meat: { header: '#0B5E85', card: '#F2FAFC', accent: '#0B5E85', ink: '#123E4D', selected: ['#2085A3', '#0B5E85'] },
  puja: { header: '#EEF6EA', card: '#F4FAF1', accent: '#3B762D', ink: '#294C22', selected: ['#67A84B', '#3B762D'] },
  preorder: { header: '#E4F2F5', card: '#F3FAFB', accent: '#0B5E6E', ink: '#10272C', selected: ['#168AA0', '#0B5E6E'] },
  send: { header: '#FFF1DF', card: '#FFF8E3', accent: '#FFCC33', ink: '#382A08', selected: ['#FFBB79', '#EF772E'] },
} as const satisfies Record<AppTileId, TilePalette>;

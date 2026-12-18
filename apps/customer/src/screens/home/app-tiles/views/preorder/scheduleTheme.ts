import { APP_FONT } from '../../../../../theme/fonts';
import { APP_TILE_PALETTES } from '../../appTilePalettes';

// Pre-order (scheduled delivery): deep lagoon teal with an amber accent,
// calm and planned next to Glo Now's quick red.
export const SCHEDULE = {
  teal: APP_TILE_PALETTES.preorder.accent,
  tealDeep: '#073F4A',
  tealSoft: APP_TILE_PALETTES.preorder.header,
  mist: APP_TILE_PALETTES.preorder.card,
  amber: '#FFB547',
  amberSoft: '#FFF1D9',
  ink: '#10272C',
  inkSoft: '#4E6A70',
  line: '#D5E8EB',
  font: APP_FONT,
} as const;
export const SCHEDULE_INSET = 16;

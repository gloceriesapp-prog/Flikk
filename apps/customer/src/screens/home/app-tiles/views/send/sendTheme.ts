import { APP_FONT } from '../../../../../theme/fonts';
import { APP_TILE_PALETTES } from '../../appTilePalettes';

// Send's look: sunshine yellow on warm cream, with near-black ink and
// black pills for actions. Kept here so every Send section matches.
export const SEND = {
  yellow: APP_TILE_PALETTES.send.accent,
  yellowDeep: '#E4A918',
  sun: APP_TILE_PALETTES.send.selected,
  cream: APP_TILE_PALETTES.send.header,
  creamDeep: '#FFE6A0',
  ink: '#1A1A1A',
  inkSoft: '#5C5440',
  muted: '#9A9078',
  card: '#FFFFFF',
  line: '#F0DDA6',
  font: APP_FONT,
} as const;

export const SEND_INSET = 16;

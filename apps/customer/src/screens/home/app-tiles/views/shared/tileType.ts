import { APP_FONT } from '../../../../../theme/fonts';

// One type scale for every tile page (Send, Pre order, Mallige & Puja),
// matched to Glo Now: the app font (Figtree), section headings 20/24 bold
// (components/SectionTitle), helper lines 13.5/18 medium grey.
export const TILE_TYPE = {
  hero: { fontFamily: APP_FONT.extrabold, fontSize: 28, lineHeight: 32, letterSpacing: -0.8 },
  cardTitle: { fontFamily: APP_FONT.bold, fontSize: 17, lineHeight: 21, letterSpacing: -0.2 },
  body: { fontFamily: APP_FONT.medium, fontSize: 13.5, lineHeight: 18 },
  label: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 17 },
  caption: { fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 16 },
  kicker: { fontFamily: APP_FONT.extrabold, fontSize: 11, letterSpacing: 1.6 },
} as const;
export const TILE_MUTED = '#6E7178';

// Header-only identities. Content surfaces and product cards stay white.
export interface HomeHeaderPalette {
  header: string;
  // Optional middle stop of the header gradient, at MID_STOP (45%).
  mid?: string;
  // Optional sky: the top header fades header -> headerTo, then the category
  // row continues from headerTo through row.colors down to white.
  headerTo?: string;
  row?: { colors: readonly [string, string, ...string[]]; locations: readonly [number, number, ...number[]] };
  // Optional fade drawn behind the top half of the first Home section, from
  // the row's end colour down to white.
  below?: readonly [string, string, ...string[]];
  bottom: string;
  strip: string;
  accent: string;
  sectionTint: string;
  // Force white header text (and the dark-header look) even when the colour
  // is light enough that ink would score higher on contrast. Brand choice.
  whiteText?: boolean;
}
export const UDUPI_HEADER_COLOR = '#FFC93C';
// One brand header for every tab (#FF5200, white text); the band under it
// and the bento block use the same colour. Kept per tab so a tab can get its
// own colour again with a one-line change.
const BRAND_HEADER = { header: '#FF5200', bottom: '#FF5200', strip: '#C24000', accent: '#B23A00', sectionTint: '#FFFFFF', whiteText: true } as const;
// Category tabs: a top -> mid (45%) -> bottom gradient fading towards white.
export const MID_STOP = 0.45;
// All tab: coastal sky blue lightening into the white shopping area. Light
// enough for ink text; the brand red (#F81947) is untouched.
const SKY_HEADER = {
  header: '#65BCE3', headerTo: '#9DD9EF',
  row: { colors: ['#9DD9EF', '#D2EDF7'], locations: [0, 1] },
  below: ['#D2EDF7', '#F3FAFD', '#FFFFFF'],
  bottom: '#D2EDF7', strip: '#3E9FCB', accent: '#242B3F', sectionTint: '#FFFFFF', whiteText: false,
} as const;
export const HOME_TAB_PALETTES = {
  all: SKY_HEADER,
  christmas: { header: '#E8505B', mid: '#F49AA0', bottom: '#FFE6E8', strip: '#C8102E', accent: '#C8102E', sectionTint: '#FFFFFF' }, // Festive red
  grocery: { header: '#F5A623', mid: '#FAC66E', bottom: '#FFF1D9', strip: '#D98C0B', accent: '#8E1B2E', sectionTint: '#FFFFFF' }, // Haldi amber
  fresh: { header: '#72C150', mid: '#A6DA87', bottom: '#E5FAD6', strip: '#5AA63A', accent: '#2F7D32', sectionTint: '#FFFFFF' }, // Leaf green
  meat: { header: '#4BB0E6', mid: '#8ECDF0', bottom: '#E2F4FF', strip: '#0B5E85', accent: '#0B5E85', sectionTint: '#FFFFFF' }, // Malpe sea blue
  dairy: BRAND_HEADER,
  sweets: { header: '#F07AAE', mid: '#F7AECF', bottom: '#FFE8F2', strip: '#D9568F', accent: '#BE185D', sectionTint: '#FFFFFF' }, // Rose pink
} as const satisfies Record<string, HomeHeaderPalette>;
const aliases: Record<string, keyof typeof HOME_TAB_PALETTES> = {
  all: 'all',
  christmas: 'christmas',
  festival: 'christmas',
  festivals: 'christmas',
  grocery: 'grocery',
  groceries: 'grocery',
  fresh: 'fresh',
  vegetables: 'fresh',
  'non veg': 'meat',
  nonveg: 'meat',
  'non vegetarian': 'meat',
  meat: 'meat',
  'meat & fish': 'meat',
  'meat and fish': 'meat',
  'meat & seafood': 'meat',
  chicken: 'meat',
  dairy: 'dairy',
  'dairy & fresh': 'dairy',
  sweets: 'sweets',
};
export function paletteForTab(key: string): HomeHeaderPalette | undefined {
  const normalized = key.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  const id = aliases[normalized];
  return id ? HOME_TAB_PALETTES[id] : undefined;
}
export function headerLuminance(hex: string) {
  const channels = [1, 3, 5]
    .map((index) => parseInt(hex.slice(index, index + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}
const WHITE_TEXT_COLORS = new Set(Object.values(HOME_TAB_PALETTES as Record<string, HomeHeaderPalette>)
  .filter((palette) => palette.whiteText).flatMap((palette) => [palette.header, palette.bottom, palette.strip].map((c) => c.toLowerCase())));
export function isLightHeaderColor(hex: string) {
  if (WHITE_TEXT_COLORS.has(hex.toLowerCase())) return false;
  return headerLuminance(hex) > 0.179;
}
export function headerForegroundFor(hex: string) {
  return isLightHeaderColor(hex) ? '#101C10' : '#FFFFFF';
}
export function paletteForHeaderColor(header: string): HomeHeaderPalette {
  if (header.toUpperCase() === UDUPI_HEADER_COLOR)
    return { header: UDUPI_HEADER_COLOR, bottom: UDUPI_HEADER_COLOR, strip: '#FFF5D6', accent: '#7A4B00', sectionTint: '#FFFFFF' };
  return (
    Object.values(HOME_TAB_PALETTES).find(
      (palette) => palette.header.toLowerCase() === header.toLowerCase(),
    ) ?? { header, bottom: header, strip: header, accent: isLightHeaderColor(header) ? '#101C10' : header, sectionTint: '#FFFFFF' }
  );
}

import { Platform } from 'react-native';
import { APP_TILE_PALETTES } from '../app-tiles/appTilePalettes';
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
// Shared All/Dairy header identity. Yellow uses dark text for readable contrast.
const BRAND_HEADER = { header: '#FDEE00', bottom: '#FDEE00', strip: '#D1C300', accent: '#242B3F', sectionTint: '#FFFFFF', whiteText: false } as const;
// Category tabs: a top -> mid (45%) -> bottom gradient fading towards white.
export const MID_STOP = 0.45;
// Home All gradient. Its base continues below the header without restarting
// the lighter top colour; action buttons retain their brand pink.
export const HOME_HEADER_BACKGROUND = '#6BB353';
// Continue this exact end colour behind search, quick categories and gifts.
export const HOME_HEADER_BASE = '#288237';
export const ALL_HEADER_GRADIENT = [HOME_HEADER_BACKGROUND, HOME_HEADER_BASE, HOME_HEADER_BASE] as const;
export const ALL_HEADER_GRADIENT_LOCATIONS = [0, 0.42, 1] as const;
// Returning shoppers only: the welcome-gift header above remains unchanged.
export const EMERALD_NIGHT_GRADIENT = ['#083F3A', '#176B5B', '#73B5A0', '#DDEEE5', '#FFFFFF', '#FFFFFF'] as const;
export const EMERALD_NIGHT_LOCATIONS = [0, 0.25, 0.45, 0.65, 0.9, 1] as const;
export const EMERALD_NIGHT_PALETTE: HomeHeaderPalette = {
  header: EMERALD_NIGHT_GRADIENT[0], headerTo: '#FFFFFF', bottom: '#FFFFFF',
  strip: EMERALD_NIGHT_GRADIENT[0], accent: '#176B5B', sectionTint: '#FFFFFF',
  row: { colors: ['#FFFFFF', '#FFFFFF'], locations: [0, 1] }, whiteText: true,
};
// Retained for the disabled video component; Home uses EmeraldNightBackground.
export const ALL_HEADER_VIDEO_OVERLAY = ['#07544366', '#26866B55', '#9ED1BA77'] as const;
const SKY_HEADER = {
  header: ALL_HEADER_GRADIENT[0], headerTo: ALL_HEADER_GRADIENT[2],
  row: { colors: [ALL_HEADER_GRADIENT[2], ALL_HEADER_GRADIENT[2]], locations: [0, 1] },
  bottom: ALL_HEADER_GRADIENT[2], strip: ALL_HEADER_GRADIENT[0], accent: '#242B3F', sectionTint: '#FFFFFF', whiteText: true,
} as const;
export const MEAT_HEADER_GRADIENT = ['#A8152C', '#C32235', '#D83841'] as const;
export const MEAT_HEADER_GRADIENT_LOCATIONS = [0, 0.5, 1] as const;
export function meatHeaderPalette(platform: string): HomeHeaderPalette {
  const solid = platform === 'android';
  const header = solid ? MEAT_HEADER_GRADIENT[1] : MEAT_HEADER_GRADIENT[0];
  const bottom = solid ? MEAT_HEADER_GRADIENT[1] : MEAT_HEADER_GRADIENT[2];
  return { header, mid: solid ? undefined : MEAT_HEADER_GRADIENT[1], headerTo: solid ? undefined : bottom,
    row: { colors: [bottom, bottom], locations: [0, 1] }, bottom, strip: header,
    accent: MEAT_HEADER_GRADIENT[0], sectionTint: '#FFFFFF', whiteText: true };
}
export const HOME_TAB_PALETTES = {
  all: SKY_HEADER,
  christmas: { header: '#E8505B', mid: '#F49AA0', bottom: '#FFE6E8', strip: '#C8102E', accent: '#C8102E', sectionTint: '#FFFFFF' }, // Festive red
  grocery: { header: '#F5A623', mid: '#FAC66E', bottom: '#FFF1D9', strip: '#D98C0B', accent: '#8E1B2E', sectionTint: '#FFFFFF' }, // Haldi amber
  fresh: { header: '#72C150', mid: '#A6DA87', bottom: '#E5FAD6', strip: '#5AA63A', accent: '#2F7D32', sectionTint: '#FFFFFF' }, // Leaf green
  meat: meatHeaderPalette(Platform.OS),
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
// Each quick category's own header colour (Home's header turns this colour
// when the tab is picked): rich, slightly muted tones that suit the category
// and all carry white text. Keys are tab keys or names (letters only).
export const TAB_HEADER_COLORS: Record<string, string> = {
  grocery: '#8A5A2B', // roasted spice
  fresh: '#2E7D46', // leaf green
  meat: HOME_TAB_PALETTES.meat.header, // Burgundy gradient; solid on Android
  icecream: '#9B7BC9', // berry lavender
  snacks: '#C8571B', // tangy masala orange
  sweets: '#B36469', // rose milk
  christmas: '#1A396A', // festive midnight blue
};
// Header tiles with their own view (app-tiles/). Puja and Send get a pale,
// header with dark text; Pre order uses teal mist with deep-teal actions.
export const TILE_HEADER_TINTS: Record<'puja' | 'preorder' | 'send', string> = {
  puja: APP_TILE_PALETTES.puja.header, // jasmine (the first card's tint)
  preorder: APP_TILE_PALETTES.preorder.header, // calm teal mist
  send: APP_TILE_PALETTES.send.header, // warm amber
};
// Any other category tab.
export const DEFAULT_TAB_HEADER = '#4F7FA8'; // steel blue
const WHITE_TEXT_COLORS = new Set([
  ...Object.values(HOME_TAB_PALETTES as Record<string, HomeHeaderPalette>).filter((palette) => palette.whiteText)
    .flatMap((palette) => [palette.header, palette.bottom, palette.strip]),
  ...Object.values(TAB_HEADER_COLORS), DEFAULT_TAB_HEADER,
].map((c) => c.toLowerCase()));
export function isLightHeaderColor(hex: string) {
  if (WHITE_TEXT_COLORS.has(hex.toLowerCase())) return false;
  return headerLuminance(hex) > 0.179;
}
export function headerForegroundFor(hex: string) {
  return isLightHeaderColor(hex) ? '#101C10' : '#FFFFFF';
}
export function paletteForHeaderColor(header: string): HomeHeaderPalette {
  if (header.toLowerCase() === EMERALD_NIGHT_PALETTE.header.toLowerCase()) return EMERALD_NIGHT_PALETTE;
  if (header.toUpperCase() === UDUPI_HEADER_COLOR)
    return { header: UDUPI_HEADER_COLOR, bottom: UDUPI_HEADER_COLOR, strip: '#FFF5D6', accent: '#7A4B00', sectionTint: '#FFFFFF' };
  return (
    Object.values(HOME_TAB_PALETTES).find(
      (palette) => palette.header.toLowerCase() === header.toLowerCase(),
    ) ?? { header, bottom: header, strip: header, accent: isLightHeaderColor(header) ? '#101C10' : header, sectionTint: '#FFFFFF' }
  );
}

// Continue the light end of the quick-category row behind banner artwork.
// Resolve stable content identity first so Admin title changes retain colour.
export function headerBannerBackground(tab: { name: string; contentKey?: string }): string {
  const palette = paletteForTab(tab.contentKey ?? '') ?? paletteForTab(tab.name);
  // Fresh artwork uses the same solid leaf green as its selected top header.
  if (palette === HOME_TAB_PALETTES.fresh) return TAB_HEADER_COLORS.fresh;
  if (palette) return palette.bottom;
  if (tab.contentKey === 'regional' || ['regional', 'udupi'].includes(tab.name.trim().toLowerCase()))
    return paletteForHeaderColor(UDUPI_HEADER_COLOR).bottom;
  return HOME_TAB_PALETTES.all.bottom;
}

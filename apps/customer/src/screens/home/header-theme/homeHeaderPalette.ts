// Header-only identities. Content surfaces and product cards stay white.
export interface HomeHeaderPalette {
  header: string;
  accent: string;
  sectionTint: string;
}
export const UDUPI_HEADER_COLOR = '#FFC93C';
export const HOME_TAB_PALETTES = {
  all: { header: '#CFE4FF', accent: '#1F5FD6', sectionTint: '#F2F7FF' },
  grocery: { header: '#FBE7A8', accent: '#7F5A00', sectionTint: '#FFFAEB' },
  fresh: { header: '#CBEFD3', accent: '#16793F', sectionTint: '#F1FBF3' },
  meat: { header: '#C3ECEA', accent: '#0B6F6B', sectionTint: '#EFFAF9' },
  dairy: { header: '#DCE0FB', accent: '#4148C2', sectionTint: '#F5F6FF' },
  sweets: { header: '#FFD9BC', accent: '#A84A08', sectionTint: '#FFF5EC' },
} as const satisfies Record<string, HomeHeaderPalette>;
const aliases: Record<string, keyof typeof HOME_TAB_PALETTES> = {
  all: 'all',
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
export function paletteForTab(key: string) {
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
export function isLightHeaderColor(hex: string) {
  return headerLuminance(hex) > 0.179;
}
export function headerForegroundFor(hex: string) {
  return isLightHeaderColor(hex) ? '#101C10' : '#FFFFFF';
}
export function paletteForHeaderColor(header: string): HomeHeaderPalette {
  if (header.toUpperCase() === UDUPI_HEADER_COLOR)
    return { header: UDUPI_HEADER_COLOR, accent: '#7A4B00', sectionTint: '#FFF5D6' };
  return (
    Object.values(HOME_TAB_PALETTES).find(
      (palette) => palette.header.toLowerCase() === header.toLowerCase(),
    ) ?? { header, accent: isLightHeaderColor(header) ? '#101C10' : header, sectionTint: '#FFFFFF' }
  );
}

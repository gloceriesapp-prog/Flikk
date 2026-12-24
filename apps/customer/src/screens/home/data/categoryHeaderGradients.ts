import { HOME_TAB_PALETTES, MID_STOP, paletteForTab, UDUPI_HEADER_COLOR } from '../header-theme/homeHeaderPalette';

// Legacy header entry points share the same solid Home palettes. Only the
// existing regional/bakery artwork and Admin festival styling are retained.
export interface CategoryHeaderGradient {
  colors: readonly [string, string, string, string];
  stops: readonly [number, number, number, number];
  bottomColor: string;
}
const STOPS = [0, 0.35, 0.65, 1] as const;
function gradient(colors: readonly [string, string, string, string]): CategoryHeaderGradient {
  return { colors, stops: STOPS, bottomColor: colors[3] };
}
export function gradientForTabName(
  name: string,
  festivalHeaderColor?: string,
): CategoryHeaderGradient {
  const palette = paletteForTab(name);
  if (palette?.mid) return { colors: [palette.header, palette.mid, palette.bottom, palette.bottom], stops: [0, palette === HOME_TAB_PALETTES.meat ? 0.5 : MID_STOP, 1, 1], bottomColor: palette.bottom };
  if (palette) return gradient([palette.header, palette.header, palette.bottom, palette.bottom]);
  if (festivalHeaderColor && /^#[0-9a-f]{6}$/i.test(festivalHeaderColor)) {
    return gradient([
      festivalHeaderColor,
      festivalHeaderColor,
      festivalHeaderColor,
      festivalHeaderColor,
    ]);
  }
  const key = name.trim().toLowerCase();
  if (key === 'regional' || key === 'udupi')
    return gradient([
      UDUPI_HEADER_COLOR,
      UDUPI_HEADER_COLOR,
      UDUPI_HEADER_COLOR,
      UDUPI_HEADER_COLOR,
    ]);
  if (key === 'bakery') return gradient(['#D1AC77', '#DEBE91', '#ECD4B0', '#F8EBD5']);
  const color = (paletteForTab(name) ?? paletteForTab('all'))!.header;
  return gradient([color, color, color, color]);
}

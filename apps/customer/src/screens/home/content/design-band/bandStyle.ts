import { BAND_THEMES, type HomeContentSection } from '../contracts';

// Every designed band (plain or themed) shares one layout: a flat band colour,
// header artwork filling the right of the header, a bold title with the
// delivery time on the left, white product cards, then a full-width View All.
export const BAND_LAYOUT = {
  headerMin: 132,
  headerMax: 150,
  textWidth: '56%',
  inset: 16,
} as const;

export interface BandPalette { background: string; title: string; sub: string }

// Admin theme first, else the section's own colours, else a warm default.
export function bandPalette(section: HomeContentSection): BandPalette {
  if (section.bandTheme) {
    const theme = BAND_THEMES[section.bandTheme];
    return { background: theme.top, title: theme.title, sub: theme.sub };
  }
  const text = section.textColor || '#101C10';
  return { background: section.backgroundColor || '#FBE0C2', title: text, sub: text };
}

// Header height follows the screen width within a fixed range.
export function bandHeaderHeight(screenWidth: number) {
  return Math.max(BAND_LAYOUT.headerMin, Math.min(BAND_LAYOUT.headerMax, Math.round(screenWidth / 2.9)));
}

// View All: white unless admin picked a colour; the label flips to white on a
// dark fill so it always reads.
export function viewAllColors(fill?: string) {
  const bg = fill && /^#[0-9a-f]{6}$/i.test(fill) ? fill : '#FFFFFF';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16));
  return { bg, fg: 0.299 * r! + 0.587 * g! + 0.114 * b! > 150 ? '#1E2026' : '#FFFFFF' };
}

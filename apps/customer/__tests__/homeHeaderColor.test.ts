import { HEADER_COLORS, headerColorFor, headerStripColor } from '../src/screens/home/header-theme/homeHeaderTheme';
import { HOME_TAB_PALETTES, meatHeaderPalette, headerLuminance, headerForegroundFor, paletteForHeaderColor  } from '../src/screens/home/header-theme/homeHeaderPalette';
import { gradientForTabName } from '../src/screens/home/data/categoryHeaderGradients';

jest.mock('react-native-reanimated', () => ({}));
const contrast = (a: string, b: string) => {
  const values = [headerLuminance(a), headerLuminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
it.each([
  ['All', '#0E3C02', '#0E3C02', '#082501', '#FFFFFF'],
  ['Christmas', '#C8102E', '#E8505B', '#FFE6E8', '#101C10'],
  ['Grocery', '#D98C0B', '#F5A623', '#FFF1D9', '#101C10'],
  ['Fresh', '#5AA63A', '#72C150', '#E5FAD6', '#101C10'],
  ['Non Veg', HOME_TAB_PALETTES.meat.strip, HOME_TAB_PALETTES.meat.header, HOME_TAB_PALETTES.meat.bottom, '#FFFFFF'],
  ['Dairy', '#D1C300', '#FDEE00', '#FDEE00', '#101C10'],
  ['Sweets', '#D9568F', '#F07AAE', '#FFE8F2', '#101C10'],
])('uses the exact %s header endpoints, strip and foreground', (name, strip, top, bottom, text) => {
  // All is green; categories have their own colour; anything else is steel blue.
  const own: Record<string, string> = { All: '#0E3C02', Grocery: '#8A5A2B', Fresh: '#2E7D46', 'Non Veg': HOME_TAB_PALETTES.meat.header, Christmas: '#1A396A', Sweets: '#B36469' };
  expect(headerColorFor({ udupi: false, preorder: false, tabName: name })).toBe(own[name] ?? '#4F7FA8');
  expect(paletteForHeaderColor(top)).toMatchObject({ header: top, bottom, strip, sectionTint: '#FFFFFF' });
  const mid = paletteForHeaderColor(top).mid;
  expect(gradientForTabName(name).colors).toEqual(mid ? [top, mid, bottom, bottom] : [top, top, bottom, bottom]);
  expect(headerStripColor(top)).toBe(strip);
  expect(headerForegroundFor(top)).toBe(text);
  // All light headers must retain readable dark text.
  if (!paletteForHeaderColor(top).whiteText) {
    expect(contrast(top, text)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(bottom, text)).toBeGreaterThanOrEqual(4.5);
  }
});
it('preserves readable accents on white selected tabs', () => {
  for (const palette of Object.values(HOME_TAB_PALETTES)) {
    expect(contrast(palette.accent, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  }
});
it('applies Christmas even when the published festival config has its old colour', () => {
  const input = { udupi: false, preorder: false, tabName: 'Christmas', tabKey: 'festivals', tabHeaderColor: '#76090F' };
  expect(headerColorFor(input)).toBe('#1A396A');
  expect(gradientForTabName('Christmas', '#76090F').bottomColor).toBe('#FFE6E8');
  expect(headerColorFor({ ...input, udupi: true })).toBe(HEADER_COLORS.udupi);
  expect(headerColorFor({ ...input, preorder: true })).toBe(HEADER_COLORS.preorder);
});
it('resolves translated titles by stable keys and common meat aliases', () => {
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'ದಿನಸಿ', tabKey: 'grocery' })).toBe('#8A5A2B');
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'ಹಬ್ಬ', tabKey: 'festivals' })).toBe('#1A396A');
  for (const name of ['Non-Veg', 'non_veg', 'Meat & Fish', 'Chicken']) expect(headerColorFor({ udupi: false, preorder: false, tabName: name })).toBe(HOME_TAB_PALETTES.meat.header);
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'Dairy', tabKey: 'grocery' })).toBe('#8A5A2B');
  expect(headerColorFor({ udupi: false, preorder: false })).toBe('#0E3C02');
});
it('retains the existing gold Udupi header', () => {
  expect(HEADER_COLORS.udupi).toBe('#FFC93C');
  expect(gradientForTabName('udupi').colors).toEqual(Array(4).fill('#FFC93C'));
});
it('keeps legacy mode strips distinct while All and Meat use continuous headers', () => {
  // The selected mode tab is filled with the header colour on a strip-coloured band.
  for (const palette of Object.values(HOME_TAB_PALETTES)) {
    if (palette === HOME_TAB_PALETTES.all || palette === HOME_TAB_PALETTES.meat) continue; // Continuous headers have no separate mode strip.
    expect(palette.strip.toLowerCase()).not.toBe(palette.header.toLowerCase());
    expect(contrast(palette.strip, palette.header)).toBeGreaterThanOrEqual(1.3);
  }
});

it('gives every quick category its own header colour, all with white text', () => {
  const color = (tabName: string, tabKey?: string) => headerColorFor({ udupi: false, preorder: false, tabName, tabKey });
  expect(color('All', 'all')).toBe('#0E3C02');
  expect(color('Meat', 'meat')).toBe(HOME_TAB_PALETTES.meat.header);
  expect(color('Fresh', 'fresh')).toBe('#2E7D46');
  expect(color('Grocery', 'grocery')).toBe('#8A5A2B');
  expect(color('Snacks', 'custom-7995559e')).toBe('#C8571B');
  expect(color('Ice Cream', 'custom-d25eae29')).toBe('#9B7BC9');
  expect(color('Sweets', 'sweets')).toBe('#B36469');
  expect(color('Toys', 'custom-1')).toBe('#4F7FA8');
  for (const name of ['All', 'Meat', 'Fresh', 'Grocery', 'Snacks', 'Icecream', 'Sweets', 'Toys']) expect(headerForegroundFor(color(name))).toBe('#FFFFFF');
});

it('uses solid #C8102E across header, banner and strip on both platforms', () => {
  expect(meatHeaderPalette('android')).toMatchObject({ header: '#C8102E', bottom: '#C8102E', strip: '#C8102E', accent: '#C8102E', headerTo: undefined, mid: undefined });
  expect(meatHeaderPalette('ios')).toMatchObject({ header: '#C8102E', bottom: '#C8102E', strip: '#C8102E', accent: '#C8102E', headerTo: undefined, mid: undefined });
});

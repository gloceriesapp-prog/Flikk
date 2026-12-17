import { HEADER_COLORS, headerColorFor, headerStripColor } from '../src/screens/home/header-theme/homeHeaderTheme';
import { HOME_TAB_PALETTES, headerLuminance, headerForegroundFor, paletteForHeaderColor , isLightHeaderColor } from '../src/screens/home/header-theme/homeHeaderPalette';
import { gradientForTabName } from '../src/screens/home/data/categoryHeaderGradients';

import { BENTO_PALETTES, bentoPalette } from '../src/screens/home/today-grid/carousel/carouselLayout';
jest.mock('react-native-reanimated', () => ({}));
const contrast = (a: string, b: string) => {
  const values = [headerLuminance(a), headerLuminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
};
it.each([
  ['All', '#00351E', '#00351E', '#00351E', '#FFFFFF'],
  ['Christmas', '#C8102E', '#E8505B', '#FFE6E8', '#101C10'],
  ['Grocery', '#D98C0B', '#F5A623', '#FFF1D9', '#101C10'],
  ['Fresh', '#5AA63A', '#72C150', '#E5FAD6', '#101C10'],
  ['Non Veg', '#0B5E85', '#4BB0E6', '#E2F4FF', '#101C10'],
  ['Dairy', '#D1C300', '#FDEE00', '#FDEE00', '#101C10'],
  ['Sweets', '#D9568F', '#F07AAE', '#FFE8F2', '#101C10'],
])('uses the exact %s header endpoints, strip and foreground', (name, strip, top, bottom, text) => {
  // Grocery, Fresh and Meat have their own header; the rest share the green.
  const own: Record<string, string> = { Grocery: '#79452B', Fresh: '#287D3C', 'Non Veg': '#8B2332' };
  expect(headerColorFor({ udupi: false, preorder: false, tabName: name })).toBe(own[name] ?? '#00351E');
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
  expect(headerColorFor(input)).toBe('#00351E');
  expect(gradientForTabName('Christmas', '#76090F').bottomColor).toBe('#FFE6E8');
  expect(headerColorFor({ ...input, udupi: true })).toBe(HEADER_COLORS.udupi);
  expect(headerColorFor({ ...input, preorder: true })).toBe(HEADER_COLORS.preorder);
});
it('resolves translated titles by stable keys and common meat aliases', () => {
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'ದಿನಸಿ', tabKey: 'grocery' })).toBe('#79452B');
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'ಹಬ್ಬ', tabKey: 'festivals' })).toBe('#00351E');
  for (const name of ['Non-Veg', 'non_veg', 'Meat & Fish', 'Chicken']) expect(headerColorFor({ udupi: false, preorder: false, tabName: name })).toBe('#8B2332');
  expect(headerColorFor({ udupi: false, preorder: false, tabName: 'Dairy', tabKey: 'grocery' })).toBe('#79452B');
  expect(headerColorFor({ udupi: false, preorder: false })).toBe('#00351E');
});
it('retains the existing gold Udupi header', () => {
  expect(HEADER_COLORS.udupi).toBe('#FFC93C');
  expect(gradientForTabName('udupi').colors).toEqual(Array(4).fill('#FFC93C'));
});
it('keeps the mode switch visible: every strip differs from its header', () => {
  // The selected mode tab is filled with the header colour on a strip-coloured band.
  for (const palette of Object.values(HOME_TAB_PALETTES)) {
    if (palette === HOME_TAB_PALETTES.all) continue; // Emerald Night is one continuous header, without a separate mode strip.
    expect(palette.strip.toLowerCase()).not.toBe(palette.header.toLowerCase());
    expect(contrast(palette.strip, palette.header)).toBeGreaterThanOrEqual(1.3);
  }
});

it('gives Meat, Fresh, Grocery, Snacks and Ice cream their own header; other tabs stay green', () => {
  const color = (tabName: string, tabKey?: string) => headerColorFor({ udupi: false, preorder: false, tabName, tabKey });
  expect(color('Meat', 'meat')).toBe('#8B2332');
  expect(color('Fresh', 'fresh')).toBe('#287D3C');
  expect(color('Grocery', 'grocery')).toBe('#79452B');
  expect(color('Snacks', 'custom-7995559e')).toBe('#C45116');
  expect(color('Ice Cream', 'custom-d25eae29')).toBe('#713DA6');
  expect(color('Icecream')).toBe('#713DA6');
  expect(color('Sweets', 'sweets')).toBe('#00351E');
  expect(color('All', 'all')).toBe('#00351E');
});

it('gives every bento card a pale header tint that takes dark header text', () => {
  for (const palette of BENTO_PALETTES) expect(isLightHeaderColor(palette.header)).toBe(true);
  expect(bentoPalette(5)).toBe(BENTO_PALETTES[0]);
  expect(bentoPalette(-1)).toBe(BENTO_PALETTES[4]);
});

// Exact sizes measured from the Noon reference screenshot (402pt viewport, 3x DPR):
// 104×133pt rounded portrait cards, 10pt gap, 12pt side inset, 24×16pt chevron pill,
// and a centred 40×4pt pill pager indicator below.
export const CATEGORY_CARD = {
  width: 104,
  height: 133,
  gap: 10,
  inset: 12,
  radius: 16,
  padding: 10,
  arrowWidth: 24,
  arrowHeight: 16,
  pagerWidth: 40,
  pagerHeight: 4,
  pagerTrack: '#E5E5E5',
  pagerActive: '#404553',
} as const;

export const MAX_CATEGORY_CARDS = 10;

export interface CategoryCardTint {
  colors: readonly [string, string];
  textTheme: 'dark' | 'light';
}

export const CATEGORY_CARD_TINTS: readonly CategoryCardTint[] = [
  { colors: ['#FFD131', '#FFB400'], textTheme: 'dark' },
  { colors: ['#002F6C', '#0A5EB0'], textTheme: 'light' },
  { colors: ['#B84A00', '#EE6C12'], textTheme: 'light' },
  { colors: ['#B2E2E8', '#D8F0F2'], textTheme: 'dark' },
  { colors: ['#F1E4F7', '#E3CDEE'], textTheme: 'dark' },
  { colors: ['#DDF2DC', '#BFE4BC'], textTheme: 'dark' },
];

import { placeBanners, rowsForScreen } from '../src/screens/home/sliding-banners/placeBanners';

const card = { title: 'x' } as never;
const row = (id: string, placement: string, screen = 'all') => ({ id, placement, screen, enabled: true, order: 0, seconds: 3, cards: [card] });
const place = (keys: string[], rows: ReturnType<typeof row>[]) =>
  placeBanners(keys.map((key) => ({ key })), rows, (r) => ({ key: r.id })).map((item) => item.key);

test('places rows after a block, at the ends, and keeps their order', () => {
  expect(place(['a', 'b', 'brand-footer'], [row('1', 'a'), row('2', 'a'), row('3', 'bottom')])).toEqual(['a', '1', '2', 'b', '3', 'brand-footer']);
});

test('top and a missing block sit under a tab header banner', () => {
  expect(place(['quick-category-header-banner', 'a'], [row('1', 'gone')])).toEqual(['quick-category-header-banner', '1', 'a']);
});

test('only live rows of this screen are used', () => {
  expect(rowsForScreen([row('1', 'top'), row('2', 'top', 'tab-1'), { ...row('3', 'top'), enabled: false }], 'all').map((r) => r.id)).toEqual(['1']);
});

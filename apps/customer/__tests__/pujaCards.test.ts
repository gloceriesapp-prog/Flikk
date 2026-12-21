import { PUJA_PALETTES, pujaCards } from '../src/screens/home/app-tiles/views/puja/pujaCards';
import { headerForegroundFor } from '../src/screens/home/header-theme/homeHeaderPalette';

const p = (id: string, name: string) => ({ id, name }) as never;

it('splits flowers from other puja items and closes with a poster', () => {
  const cards = pujaCards([p('1', 'Fresh Mallige (Jasmine)'), p('2', 'Camphor Tablets'), p('3', 'Rose Garland'), p('4', 'Kumkum')]);
  expect(cards.map(card => card.key)).toEqual(['flowers', 'essentials', 'poster']);
  expect(cards[0]).toMatchObject({ kind: 'list', products: [{ id: '1' }, { id: '3' }] });
  expect(cards[1]).toMatchObject({ kind: 'list', products: [{ id: '2' }, { id: '4' }] });
});

it('skips an empty group and caps each card at four rows', () => {
  const many = Array.from({ length: 6 }, (_, i) => p(String(i), `Agarbatti ${i}`));
  const cards = pujaCards(many);
  expect(cards.map(card => card.key)).toEqual(['essentials', 'poster']);
  expect(cards[0]).toMatchObject({ products: expect.any(Array) });
  expect((cards[0] as { products: unknown[] }).products).toHaveLength(4);
  expect(pujaCards([]).map(card => card.key)).toEqual(['poster']);
});

it('gives every card a pale header tint that keeps dark header text', () => {
  for (const palette of Object.values(PUJA_PALETTES)) expect(headerForegroundFor(palette.header)).toBe('#101C10');
});

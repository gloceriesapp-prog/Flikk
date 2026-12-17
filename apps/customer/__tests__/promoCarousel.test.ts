import { buildFreshPromoCards } from '../src/screens/home/fresh/freshPromoCards';
import { carouselMetrics, loopIndex } from '../src/screens/home/promo-carousel/carouselLayout';
import type { ApiProduct } from '../src/api/products';

import { buildMeatPromoCards, meatCarouselPosition } from '../src/screens/home/meat/meatPromoCards';

const product = (id: string, image_url: string | null, image_has_alpha = false) => ({ id, name: id, image_url, image_has_alpha } as ApiProduct);

it('puts admin posters first, then one card per Fresh group that has photos', () => {
  const cards = buildFreshPromoCards([{ id: 'p1', imageUrl: 'https://x/p1.webp' }], {
    everyday: [product('a', 'https://x/a.webp'), product('b', 'https://x/b.webp', true)],
    fruits: [product('c', null)],
  });
  expect(cards.map(card => card.key)).toEqual(['poster-p1', 'group-everyday']);
  // Cut-out photos lead; no card for a group without any photo.
  expect(cards[1]).toMatchObject({ kind: 'group', target: 'everyday', imageUrls: ['https://x/b.webp', 'https://x/a.webp'] });
});

it('caps each group card at three distinct photos', () => {
  const [card] = buildFreshPromoCards([], { fruits: ['1', '2', '2', '3', '4'].map((id, i) => product(`f${i}`, `https://x/${id}.webp`)) });
  expect(card).toMatchObject({ imageUrls: ['https://x/1.webp', 'https://x/2.webp', 'https://x/3.webp'] });
});

it('centres a 78% card with its neighbours peeking in', () => {
  const metrics = carouselMetrics(400);
  expect(metrics).toMatchObject({ cardWidth: 312, cardHeight: 206, interval: 322, sideInset: 44 });
  expect(metrics.sidePull).toBeCloseTo(15.6);
});

it('loops back to the same card in the middle copy', () => {
  expect(loopIndex(0, 3)).toBe(3);
  expect(loopIndex(5, 3)).toBe(5);
  expect(loopIndex(6, 3)).toBe(3);
  expect(loopIndex(8, 3)).toBe(5);
  expect(loopIndex(2, 1)).toBe(2);
});

it('places the Meat carousel after Prawns & Crab, else after the third shelf', () => {
  expect(meatCarouselPosition(['Fish curry tonight?', 'Tawa fry tonight?', 'Prawns & Crab', 'Nati Kori'])).toBe(3);
  expect(meatCarouselPosition(['Prawns and Crab'])).toBe(1);
  expect(meatCarouselPosition(['A', 'B', 'C', 'D', 'E'])).toBe(3);
  expect(meatCarouselPosition(['A'])).toBe(1);
});

it('builds one Meat card per product section with photos, targeting the section', () => {
  const stock = [{ id: 'c1', name: 'Chicken', category: 'Meat', store_id: 's', price: 1, original_price: null, image_url: 'https://x/c1.webp' }];
  const pick = (productIds: string[]) => ({ mode: 'manual', productIds, categoryIds: [], storeIds: [], includeTerms: [], excludeTerms: [], discountedOnly: false });
  const sections = [
    { id: 's1', kind: 'products', title: 'Chicken sukka', enabled: true, selection: pick(['c1']) },
    { id: 's2', kind: 'products', title: 'Egg Basket', enabled: true, selection: pick(['missing']) },
  ] as never;
  expect(buildMeatPromoCards(sections, stock)).toMatchObject([{ kind: 'group', target: 's1', title: 'Chicken sukka', imageUrls: ['https://x/c1.webp'] }]);
});

import { buildFreshPromoCards } from '../src/screens/home/fresh/promo-carousel/freshPromoCards';
import { carouselMetrics, loopIndex } from '../src/screens/home/fresh/promo-carousel/carouselLayout';
import type { ApiProduct } from '../src/api/products';

const product = (id: string, image_url: string | null, image_has_alpha = false) => ({ id, name: id, image_url, image_has_alpha } as ApiProduct);

it('puts admin posters first, then one card per Fresh group that has photos', () => {
  const cards = buildFreshPromoCards([{ id: 'p1', imageUrl: 'https://x/p1.webp' }], {
    everyday: [product('a', 'https://x/a.webp'), product('b', 'https://x/b.webp', true)],
    fruits: [product('c', null)],
  });
  expect(cards.map(card => card.key)).toEqual(['poster-p1', 'group-everyday']);
  // Cut-out photos lead; no card for a group without any photo.
  expect(cards[1]).toMatchObject({ kind: 'group', mode: 'everyday', imageUrls: ['https://x/b.webp', 'https://x/a.webp'] });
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

import { dealCardItems } from '../src/screens/home/deals-showcase/dealCards';
import type { Product } from '../src/screens/home/products/types';

const product = (id: string, price: number, originalPrice?: number, imageUrl: string | undefined = `https://x/${id}.webp`, isAvailable = true) =>
  ({ id, name: id, price, originalPrice, imageUrl, isAvailable }) as Product;

it('keeps real discounts with a photo, biggest saving first', () => {
  const items = dealCardItems([product('a', 90, 100), product('b', 50, 100), product('c', 100), product('d', 10, 100, ''), product('e', 20, 100, 'https://x/e.webp', false)]);
  expect(items.map(item => item.key)).toEqual(['b', 'a']);
  expect(items[0]).toMatchObject({ percentOff: 50, tagline: '50% OFF · NOW ₹50' });
});

it('caps the row at eight cards', () => {
  expect(dealCardItems(Array.from({ length: 12 }, (_, i) => product(`p${i}`, 50, 100)))).toHaveLength(8);
});

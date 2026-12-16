import { merchandisingBadge, withOnionBadgePreview } from '../src/screens/home/products/merchandisingBadge';
import type { Product } from '../src/screens/home/products/types';
const product = (id: string, name: string, freshnessTag?: string): Product => ({ id, name, freshnessTag, localName: '', price: 20, weight: '1 kg', rating: 0, ratingCount: '', imageSeed: id });
it('recognises saved Best Seller values without treating freshness as a sales claim', () => {
  expect(merchandisingBadge(' Best Seller ')).toBe('BEST SELLER');
  expect(merchandisingBadge('bestseller')).toBe('BEST SELLER');
  expect(merchandisingBadge('Farm Fresh')).toBeUndefined();
  expect(merchandisingBadge()).toBeUndefined();
});
it('previews only one onion in Everyday Needs and preserves catalogue objects', () => {
  const products = [product('powder', 'Onion powder'), product('onion', 'Red Onion'), product('other-onion', 'Onion'), product('potato', 'Potato')];
  const result = withOnionBadgePreview(products, 'Everyday Needs');
  expect(result.filter(item => item.freshnessTag === 'Best Seller').map(item => item.id)).toEqual(['onion']);
  expect(products.every(item => !item.freshnessTag)).toBe(true);
  expect(result[0]).toBe(products[0]);
  expect(result[3]).toBe(products[3]);
});
it('does not apply the preview in other sections or override saved tags', () => {
  const products = [product('onion', 'Onion', 'Farm Fresh')];
  expect(withOnionBadgePreview(products, 'Everyday Needs')).toBe(products);
  expect(withOnionBadgePreview([product('onion', 'Onion')], 'Fresh')).toEqual([product('onion', 'Onion')]);
});

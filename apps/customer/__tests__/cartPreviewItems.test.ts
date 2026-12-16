import { cartPreviewItems } from '../src/components/CartBar/cartPreviewItems';
import type { CartItem } from '../src/store/useCartStore';
const item = (id: string, productId = id): CartItem => ({ id, productId, storeId: 'store', name: id, weight: '1 kg', price: 10, quantity: 1 });
it('shows the three newest additions and drops the oldest preview without touching the cart', () => {
  const items = ['a','b','c','d'].map(id => item(id));
  expect(cartPreviewItems(items, ['b','c','d']).map(p => p.id)).toEqual(['d','c','b']);
  expect(items.map(p => p.id)).toEqual(['a','b','c','d']);
});
it('moves a re-added product to the front and backfills removed previews', () => {
  const items = ['a','b','c','d'].map(id => item(id));
  expect(cartPreviewItems(items,['c','d','a']).map(p => p.id)).toEqual(['a','d','c']);
  expect(cartPreviewItems(items.filter(p => p.id !== 'd'),['b','c','d']).map(p => p.id)).toEqual(['c','b','a']);
});
it('uses distinct products across variants and restores old drafts without recent history', () => {
  const items = [item('a'),item('b'),item('c-1','c'),item('c-2','c')];
  expect(cartPreviewItems(items,['b','c-1','c-2']).map(p => p.id)).toEqual(['c-2','b','a']);
  expect(cartPreviewItems([item('a'),item('b')]).map(p => p.id)).toEqual(['b','a']);
  expect(cartPreviewItems([])).toEqual([]);
});

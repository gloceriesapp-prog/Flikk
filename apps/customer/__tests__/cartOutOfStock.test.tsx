import { act, renderHook } from '@testing-library/react-native';
import { outOfStockItems, outOfStockNotice, rowStockMessage, useRemoveOutOfStock } from '../src/screens/cart/quote/outOfStock';
import { useCartStore, type CartItem } from '../src/store/useCartStore';
import type { CartAvailability } from '../src/api/checkout';

const item = (id: string, name: string) => ({ id, productId: id, name, weight: '1 pc', price: 10, quantity: 2, storeId: 's', storeName: 'S', imageUrl: '' }) as unknown as CartItem;
const line = (id: string, status: string, message: string | null = null) => ({
  product_id: id, variant_id: null, option_id: null, cut_size: null, serving: null, quantity: 2,
  eligible: status === 'AVAILABLE', status, message, availableQuantity: status === 'INSUFFICIENT_STOCK' ? 1 : null,
});
const availability = (lines: ReturnType<typeof line>[]): CartAvailability => ({ eligible: false, issues: [], lines });

beforeEach(() => useCartStore.setState({ items: [item('milk', 'Milk'), item('pepsi', 'Pepsi 1L'), item('rice', 'Rice')] }));

it('picks only lines that can never be bought, and words rows without stock counts', () => {
  const lines = availability([line('milk', 'AVAILABLE'), line('pepsi', 'OUT_OF_STOCK', 'Out of stock'), line('rice', 'INSUFFICIENT_STOCK', 'Only 1 available. Reduce the quantity.')]).lines;
  expect(outOfStockItems(useCartStore.getState().items, lines).map(i => i.name)).toEqual(['Pepsi 1L']);
  expect(rowStockMessage(lines[2])).toBe('Not enough in stock. Reduce the quantity.');
  expect(rowStockMessage(line('x', 'STORE_CLOSED', 'Shop closed'))).toBeNull();
  expect(outOfStockNotice(['Pepsi 1L'])).toBe('Pepsi 1L is out of stock and was removed from your cart.');
  expect(outOfStockNotice(['A', 'B'])).toBe('2 items are out of stock and were removed from your cart: A, B.');
});

it('removes out-of-stock lines only on a fresh check, then lists them until dismissed', async () => {
  const data = availability([line('milk', 'AVAILABLE'), line('pepsi', 'OUT_OF_STOCK'), line('rice', 'PRODUCT_UNAVAILABLE')]);
  const hook = await renderHook((props: { fresh: boolean }) => useRemoveOutOfStock(data, props.fresh), { initialProps: { fresh: false } });
  expect(useCartStore.getState().items).toHaveLength(3);
  await hook.rerender({ fresh: true });
  expect(useCartStore.getState().items.map(i => i.name)).toEqual(['Milk']);
  expect(hook.result.current.removed).toEqual(['Pepsi 1L', 'Rice']);
  expect(hook.result.current.removedItems).toMatchObject([{id:'pepsi',price:10,weight:'1 pc'},{id:'rice',price:10}]);
  await act(() => hook.result.current.dismiss());
  expect(hook.result.current.removed).toEqual([]);
});

it('retains removed product details even when the cart becomes empty', async () => {
  useCartStore.setState({items:[item('milk','Milk')]});
  const hook=await renderHook(()=>useRemoveOutOfStock(availability([line('milk','OUT_OF_STOCK')]),true));
  expect(useCartStore.getState().items).toEqual([]);
  expect(hook.result.current.removedItems[0]).toMatchObject({id:'milk',name:'Milk',price:10});
  await act(()=>hook.result.current.dismiss());
  expect(hook.result.current.removedItems).toEqual([]);
});

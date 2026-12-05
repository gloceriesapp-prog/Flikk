import { apiRequest } from '../src/api/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import type { ApiProduct } from '../src/api/products';
import { useNearbyGroceryInventory } from '../src/screens/home/groceries/useNearbyGroceryInventory';
import { inventoryPreviewQuery } from '../src/screens/home/loading/inventoryQuery';

const mockStore = { id: 'shop', isOpen: true };
const mockNearby = { data: [mockStore], isPending: false, isError: false, refetch: jest.fn() };
const mockLocation = { latitude: 13, longitude: 74 };
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: (state: unknown) => unknown) => select({ location: mockLocation }) }));
jest.mock('../src/screens/home/nearby-stores/useNearbyStores', () => ({ useNearbyStores: () => mockNearby }));
jest.mock('../src/api/client', () => ({ apiRequest: jest.fn() }));

it('preserves unchanged product references but publishes real stock changes', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const key = inventoryPreviewQuery('shop', 'regional').queryKey;
  const product: ApiProduct = { id: 'rice', name: 'Rice', price: 100, stock_quantity: 4,
    local_name: null, category: 'Grocery', description: null, original_price: null, image_url: null,
    bg_color: null, is_veg: null, freshness_tag: null, product_variants: [], store_id: 'shop',
    stores: { is_active: true, name: 'Shop', fssai_number: null, address_line: null, city: null, photo_url: null } };
  client.setQueryData(key, [product]);
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = await renderHook(() => useNearbyGroceryInventory('regional'), { wrapper });
  const original = hook.result.current.visibleProducts;
  await act(() => { client.setQueryData(key, [{ ...product }]); });
  expect(hook.result.current.visibleProducts).toBe(original);
  await act(() => { client.setQueryData(key, [{ ...product, stock_quantity: 0 }]); });
  await waitFor(() => expect(hook.result.current.visibleProducts[0].stock_quantity).toBe(0));
  expect(hook.result.current.visibleProducts).not.toBe(original);
  await hook.unmount();
  client.clear();
});

it('paints warmed products while a second shop is still loading instead of showing a full loader', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const product: ApiProduct = { id: 'rice', name: 'Rice', price: 100, stock_quantity: 4,
    local_name: null, category: 'Grocery', description: null, original_price: null, image_url: null,
    bg_color: null, is_veg: null, freshness_tag: null, product_variants: [], store_id: 'shop',
    stores: { is_active: true, name: 'Shop', fssai_number: null, address_line: null, city: null, photo_url: null } };
  client.setQueryData(inventoryPreviewQuery('shop', 'regional').queryKey, [product]);
  mockNearby.data = [mockStore, { ...mockStore, id: 'other-shop' }];
  let finish!: (rows: ApiProduct[]) => void;
  const pending = new Promise<ApiProduct[]>(resolve => { finish = resolve; });
  jest.mocked(apiRequest).mockReturnValue(pending);
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const hook = await renderHook(() => useNearbyGroceryInventory('regional'), { wrapper });
  expect(hook.result.current.visibleProducts[0].id).toBe('rice');
  expect(hook.result.current.isLoading).toBe(false);
  await act(async () => { finish([]); await pending; });
  await hook.unmount();
  mockNearby.data = [mockStore];
  client.clear();
});

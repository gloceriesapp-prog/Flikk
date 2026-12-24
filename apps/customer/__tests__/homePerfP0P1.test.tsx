import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { act, cleanup, renderHook } from '@testing-library/react-native';
import type { PropsWithChildren } from 'react';
import { Platform } from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import type { ApiProduct } from '../src/api/products';
import { trimImageMemoryCache } from '../src/components/AppImage';
import {
  clearHomeReadinessCache,
  hasWarmHomeScreen,
  rememberHomeScreen,
} from '../src/screens/home/loading/homeReadinessCache';
import { HOME_IMAGE_WAIT_MS } from '../src/screens/home/loading/HomeFeedReadiness';
import { useNearbyGroceryInventory } from '../src/screens/home/groceries/useNearbyGroceryInventory';
import { inventoryPreviewQuery } from '../src/screens/home/loading/inventoryQuery';

const mockNearbyStores = [
  { id: 'shop-1', isOpen: true },
  { id: 'shop-2', isOpen: true },
];
const mockLocation = { latitude: 13.34, longitude: 74.74 };

jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (select: (state: unknown) => unknown) => select({ location: mockLocation }),
}));
jest.mock('../src/screens/home/nearby-stores/useNearbyStores', () => ({
  useNearbyStores: () => ({ data: mockNearbyStores, isPending: false, isError: false, refetch: jest.fn() }),
}));
jest.mock('../src/api/client', () => ({ apiRequest: jest.fn(() => new Promise(() => {})) }));

const makeProduct = (id: string, storeId: string): ApiProduct => ({
  id,
  name: `Product ${id}`,
  price: 100,
  stock_quantity: 5,
  local_name: null,
  category: 'Grocery',
  description: null,
  original_price: null,
  image_url: null,
  bg_color: null,
  is_veg: null,
  freshness_tag: null,
  product_variants: [],
  store_id: storeId,
  stores: { is_active: true, name: storeId, fssai_number: null, address_line: null, city: null, photo_url: null },
});

beforeEach(() => {
  clearHomeReadinessCache();
  jest.clearAllMocks();
});

it('keeps HOME_IMAGE_WAIT_MS bounded well below 1s so tabs never stall after data arrives', () => {
  expect(HOME_IMAGE_WAIT_MS).toBeLessThanOrEqual(500);
  expect(HOME_IMAGE_WAIT_MS).toBeGreaterThan(0);
});

it('detects warm destinations without mutating or falsely matching evicted caches', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const scope = 'user:0:13:74:tab:grocery';
  expect(hasWarmHomeScreen(scope, client.getQueryCache())).toBe(false);

  // Empty snapshots (zero active queries) must never report warm.
  rememberHomeScreen(scope, client.getQueryCache());
  expect(hasWarmHomeScreen(scope, client.getQueryCache())).toBe(false);

  client.setQueryData(['home', 'sample'], ['ok']);
  const observer = new QueryObserver(client, { queryKey: ['home', 'sample'], queryFn: async () => ['ok'] });
  const unsubscribe = observer.subscribe(() => {});
  rememberHomeScreen(scope, client.getQueryCache());
  expect(hasWarmHomeScreen(scope, client.getQueryCache())).toBe(true);

  unsubscribe();
  observer.destroy();
  client.clear();
  expect(hasWarmHomeScreen(scope, client.getQueryCache())).toBe(false);
  client.unmount();
});

it('preserves unchanged store product object references when another shop updates', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const key1 = inventoryPreviewQuery('shop-1', 'grocery').queryKey;
  const key2 = inventoryPreviewQuery('shop-2', 'grocery').queryKey;
  client.setQueryData(key1, [makeProduct('rice', 'shop-1')]);
  client.setQueryData(key2, [makeProduct('dal', 'shop-2')]);

  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = await renderHook(() => useNearbyGroceryInventory('grocery'), { wrapper });
  const initialRice = hook.result.current.visibleProducts.find((p) => p.id === 'rice');
  const initialDal = hook.result.current.visibleProducts.find((p) => p.id === 'dal');

  await act(() => {
    client.setQueryData(key2, [makeProduct('dal-new', 'shop-2')]);
  });

  const nextRice = hook.result.current.visibleProducts.find((p) => p.id === 'rice');
  const nextDal = hook.result.current.visibleProducts.find((p) => p.id === 'dal-new');
  expect(nextRice).toBe(initialRice);
  expect(nextDal).not.toBe(initialDal);

  await hook.unmount();
  await cleanup();
  client.clear();
  client.unmount();
});

it('throttles Android image memory trimming while remaining a no-op on iOS', () => {
  const clearSpy = jest.spyOn(ExpoImage, 'clearMemoryCache').mockResolvedValue(true);
  const originalOs = Platform.OS;
  try {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    trimImageMemoryCache(0);
    expect(clearSpy).not.toHaveBeenCalled();

    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    trimImageMemoryCache(0);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    trimImageMemoryCache(60_000);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  } finally {
    Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
    clearSpy.mockRestore();
  }
});

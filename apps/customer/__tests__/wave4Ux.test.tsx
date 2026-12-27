import React from 'react';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { freeDeliveryBarMessage } from '../src/components/CartBar/freeDeliveryBarMessage';
import {
  addressMismatchPrompt,
  confirmAddressMismatch,
  formatDistance,
} from '../src/screens/cart/payment/addressDistanceGuard';
import {
  MAX_RECENT_SEARCHES,
  SearchChips,
  mergeRecentSearches,
  withRecentImage,
} from '../src/screens/search/components/SearchChips';
import {
  HOME_SECTIONS_CACHE_KEY,
  loadCachedHomeSections,
  resetHomeSectionsMemoryCache,
  saveCachedHomeSections,
} from '../src/screens/home/useHomeSections';
import { BuyAgainSection } from '../src/screens/home/buy-again/BuyAgainSection';
import { getLiveDeviceFix } from '../src/location/deviceLocation';
import { fetchBuyItAgain } from '../src/api/orders';
import { useAuthStore } from '../src/store/useAuthStore';
import { useLocationStore } from '../src/store/useLocationStore';
import type { Product } from '../src/screens/home/products/types';

const mockNavigate = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('../src/location/deviceLocation', () => ({
  getLiveDeviceFix: jest.fn(),
}));

jest.mock('../src/api/orders', () => ({
  fetchBuyItAgain: jest.fn(),
}));

jest.mock('../src/api/deliverySettings', () => ({
  useDeliveryEstimateMinutes: () => 15,
  useCategoryWindows: () => [],
}));

jest.mock('../src/features/language/translate', () => ({
  translateUI: (_key: string, params: Record<string, unknown> | undefined, fallback: string) => {
    if (!params) return fallback;
    return fallback.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? ''));
  },
  translateCopy: (value: string) => value,
  useLanguageRender: () => 'en',
}));

jest.mock('../src/features/language/LocalizedText', () => {
  const { Text } = jest.requireActual('react-native');
  return { LocalizedText: Text };
});

jest.mock('../src/screens/home/section-heading/SectionHeadingScope', () => ({
  useSectionHeading: () => ({ settings: undefined, action: undefined }),
}));

jest.mock('../src/screens/home/products/ProductCard', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    ProductCard: ({ product }: { product: Product }) => <Text testID={`buy-again-card-${product.id}`}>{product.name}</Text>,
  };
});

jest.mock('../src/screens/home/products/ProductTitleLayout', () => ({
  ProductTitleLayout: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('../src/screens/home/products/HorizontalProductRail', () => {
  const { cloneElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    HorizontalProductRail: ({
      products,
      renderProduct,
    }: {
      products: Product[];
      renderProduct: (product: Product) => React.ReactElement;
    }) => <View>{products.map((product) => cloneElement(renderProduct(product), { key: product.id }))}</View>,
  };
});

jest.mock('../src/screens/home/components/SectionViewAll', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return {
    SectionViewAll: ({ onPress }: { onPress: () => void }) => (
      <Pressable testID="section-see-all" accessibilityRole="button" onPress={onPress}>
        <Text>See all</Text>
      </Pressable>
    ),
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  resetHomeSectionsMemoryCache();
  useAuthStore.setState({ accessToken: null, customerId: null, isGuest: true });
  useLocationStore.setState({ location: null });
});

describe('freeDeliveryBarMessage', () => {
  it('returns null when disabled, missing, or invalid threshold', () => {
    expect(freeDeliveryBarMessage(100, undefined)).toBeNull();
    expect(freeDeliveryBarMessage(100, { freeDeliveryEnabled: false, freeDeliveryThreshold: 199 })).toBeNull();
    expect(freeDeliveryBarMessage(100, { freeDeliveryEnabled: true, freeDeliveryThreshold: 0 })).toBeNull();
    expect(freeDeliveryBarMessage(-10, { freeDeliveryEnabled: true, freeDeliveryThreshold: 199 })).toBeNull();
  });

  it('rounds remaining rupees up so the user never sees Add ₹0 more', () => {
    expect(freeDeliveryBarMessage(150, { freeDeliveryEnabled: true, freeDeliveryThreshold: 199 })).toBe(
      'Add ₹49 more for free delivery',
    );
    expect(freeDeliveryBarMessage(198.6, { freeDeliveryEnabled: true, freeDeliveryThreshold: 199 })).toBe(
      'Add ₹1 more for free delivery',
    );
  });

  it('shows unlocked copy at or above threshold', () => {
    expect(freeDeliveryBarMessage(199, { freeDeliveryEnabled: true, freeDeliveryThreshold: 199 })).toBe(
      'Free delivery unlocked',
    );
    expect(freeDeliveryBarMessage(450, { freeDeliveryEnabled: true, freeDeliveryThreshold: 199 })).toBe(
      'Free delivery unlocked',
    );
  });
});

describe('addressDistanceGuard', () => {
  const now = 1_700_000_000_000;
  const baseFix = { latitude: 12.9716, longitude: 77.5946, accuracy: 10, timestamp: now };

  it('formats meters and kilometers cleanly', () => {
    expect(formatDistance(350)).toBe('350 m');
    expect(formatDistance(1240)).toBe('1.2 km');
  });

  it('ignores missing, stale, coarse, or nearby fixes', () => {
    const nearby = { label: 'Home', latitude: 12.9725, longitude: 77.5946 }; // ~100m
    expect(addressMismatchPrompt(null, nearby, 300, now)).toBeNull();
    expect(addressMismatchPrompt({ ...baseFix, timestamp: now - 20_000 }, { label: 'Office', latitude: 12.98, longitude: 77.5946 }, 300, now)).toBeNull();
    expect(addressMismatchPrompt({ ...baseFix, accuracy: 150 }, { label: 'Office', latitude: 12.98, longitude: 77.5946 }, 300, now)).toBeNull();
    expect(addressMismatchPrompt(baseFix, nearby, 300, now)).toBeNull();
    expect(addressMismatchPrompt(baseFix, { label: 'No pin', latitude: null, longitude: null }, 300, now)).toBeNull();
  });

  it('warns when address is more than 300m away beyond GPS accuracy', () => {
    const far = { label: 'Office', latitude: 12.9765, longitude: 77.5946 }; // ~545m
    const prompt = addressMismatchPrompt(baseFix, far, 300, now);
    expect(prompt).not.toBeNull();
    expect(prompt?.title).toBe('Check delivery address');
    expect(prompt?.message).toContain('Office');
    expect(prompt?.message).toContain('m away');
  });

  it('respects user alert decision in confirmAddressMismatch', async () => {
    const spy = jest.spyOn(Alert, 'alert').mockImplementation((_title, _msg, buttons) => {
      buttons?.[0]?.onPress?.(); // Change address
    });
    jest.mocked(getLiveDeviceFix).mockReturnValue({
      latitude: 12.9716,
      longitude: 77.5946,
      accuracy: 10,
      timestamp: Date.now(),
    });
    await expect(
      confirmAddressMismatch({ label: 'Home', latitude: 12.98, longitude: 77.5946 }),
    ).resolves.toBe('change');
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('SearchChips', () => {
  const terms = (entries: readonly { term: string }[]) => entries.map((entry) => entry.term);

  it('keeps the newest first, deduplicates, ignores short queries, caps at 6 and keeps pictures', () => {
    const saved = [{ term: 'Milk' }, { term: 'Eggs', image: 'https://x/eggs.webp' }];
    expect(mergeRecentSearches(saved, 'a')).toEqual(saved);
    expect(mergeRecentSearches(saved, 'eggs')).toEqual([{ term: 'eggs', image: 'https://x/eggs.webp' }, { term: 'Milk' }]);
    const capped = mergeRecentSearches(['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((term) => ({ term })), 'Seven');
    expect(capped).toHaveLength(MAX_RECENT_SEARCHES);
    expect(terms(capped)[0]).toBe('Seven');
    expect(terms(capped)).not.toContain('Six');
  });

  it('adds a picture without reordering', () => {
    const saved = [{ term: 'Atta' }, { term: 'Curd' }];
    expect(withRecentImage(saved, 'curd', 'https://x/curd.webp')).toEqual([{ term: 'Atta' }, { term: 'Curd', image: 'https://x/curd.webp' }]);
    expect(withRecentImage(saved, 'rice', 'https://x/rice.webp')).toBe(saved);
  });

  it('shows two rows of recent searches and handles taps and clear', async () => {
    const onPickTerm = jest.fn();
    const onClearRecent = jest.fn();
    const view = await render(
      <SearchChips recentSearches={[{ term: 'Curd' }, { term: 'Atta' }]} onPickTerm={onPickTerm} onClearRecent={onClearRecent} />,
    );

    expect(view.queryByText('Popular nearby')).toBeNull();
    expect(view.getByTestId('recent-rows')).toHaveStyle({ maxHeight: 96, overflow: 'hidden' });
    await fireEvent.press(view.getByTestId('recent-chip-Curd'));
    expect(onPickTerm).toHaveBeenCalledWith('Curd');

    await fireEvent.press(view.getByLabelText('Clear recent searches'));
    expect(onClearRecent).toHaveBeenCalledTimes(1);
  });

  it('shows nothing before the first search', async () => {
    const view = await render(<SearchChips recentSearches={[]} onPickTerm={jest.fn()} onClearRecent={jest.fn()} />);
    expect(view.queryByTestId('search-chips')).toBeNull();
  });
});

describe('offline Home sections cache', () => {
  it('returns undefined on corrupt AsyncStorage JSON', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue('{bad json');
    await expect(loadCachedHomeSections()).resolves.toBeUndefined();
  });

  it('persists and rehydrates validated Home sections', async () => {
    const sample = [
      {
        key: 'trending',
        title: 'Trending',
        subtitle: null,
        enabled: true,
        sortIndex: 0,
        bgColor: null,
        bannerImageUrl: null,
        custom: false,
        pinnedOnly: false,
      },
    ];
    await saveCachedHomeSections(sample);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(HOME_SECTIONS_CACHE_KEY, JSON.stringify(sample));

    resetHomeSectionsMemoryCache();
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify(sample));
    await expect(loadCachedHomeSections()).resolves.toEqual(sample);
  });
});

describe('BuyAgainSection', () => {
  const clients: QueryClient[] = [];
  afterEach(async () => {
    await cleanup();
    for (const client of clients.splice(0)) {
      client.clear();
      client.unmount();
    }
  });

  function renderWithQuery(node: React.ReactElement) {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    clients.push(client);
    return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
  }

  it('stays hidden for guests without fetching', async () => {
    const view = await renderWithQuery(<BuyAgainSection />);
    expect(view.queryByTestId('home-buy-again-section')).toBeNull();
    expect(fetchBuyItAgain).not.toHaveBeenCalled();
  });

  it('stays hidden for signed-in users with empty purchase history', async () => {
    useAuthStore.setState({ accessToken: 'tok', customerId: 'cust-1', isGuest: false });
    useLocationStore.setState({ location: { latitude: 12.97, longitude: 77.59, addressLabel: 'Home', city: 'Udupi' } });
    jest.mocked(fetchBuyItAgain).mockResolvedValue([]);

    const view = await renderWithQuery(<BuyAgainSection />);
    await waitFor(() => expect(fetchBuyItAgain).toHaveBeenCalledTimes(1));
    expect(view.queryByTestId('home-buy-again-section')).toBeNull();
  });

  it('renders products and navigates See all to Reorder', async () => {
    useAuthStore.setState({ accessToken: 'tok', customerId: 'cust-1', isGuest: false });
    useLocationStore.setState({ location: { latitude: 12.97, longitude: 77.59, addressLabel: 'Home', city: 'Udupi' } });
    jest.mocked(fetchBuyItAgain).mockResolvedValue([
      {
        id: 'p1',
        name: 'Nandini Milk',
        price: 24,
        imageUrl: 'https://example.com/milk.png',
        storeId: 's1',
      } as Product,
    ]);

    const view = await renderWithQuery(<BuyAgainSection />);
    await waitFor(() => expect(view.getByTestId('home-buy-again-section')).toBeTruthy());
    expect(view.getByTestId('buy-again-card-p1')).toBeTruthy();

    await fireEvent.press(view.getByTestId('section-see-all'));
    expect(mockNavigate).toHaveBeenCalledWith('Reorder');
  });
});

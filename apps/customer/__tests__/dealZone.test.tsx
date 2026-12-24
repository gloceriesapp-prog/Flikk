import { fireEvent, render } from '@testing-library/react-native';
import { DealProductCard } from '../src/screens/deal-zone/components/DealProductCard';
import { DealTabsBar } from '../src/screens/deal-zone/components/DealTabsBar';
import { OfferCoinsRow } from '../src/screens/deal-zone/components/OfferCoinsRow';
import { OfferZoneDivider } from '../src/screens/deal-zone/components/OfferZoneDivider';
import { buildFallbackDealZone } from '../src/screens/deal-zone/buildFallbackDealZone';
import { loadDealZoneData, type DealZoneItem, type DealZoneSection } from '../src/screens/deal-zone/useDealZone';
import { ApiError } from '../src/api/client';

const mockAddToCart = jest.fn();
const mockIncrementItem = jest.fn();
const mockDecrementItem = jest.fn();
const mockApiRequest = jest.fn();
let mockCartItems: { id: string; quantity: number }[] = [];

jest.mock('../src/api/client', () => {
  class MockApiError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return {
    ApiError: MockApiError,
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
  };
});
jest.mock('../src/api/products', () => ({
  mapApiProduct: (row: Record<string, unknown>) => ({
    id: String(row.id),
    name: String(row.name),
    localName: '',
    weight: String(row.weight ?? '1 kg'),
    price: Number(row.price),
    originalPrice: row.original_price != null ? Number(row.original_price) : undefined,
    rating: 4.5,
    ratingCount: '10',
    imageSeed: 'seed',
    isAvailable: true,
  }),
}));

jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/components/icons/iconly', () => ({ IconlyChevronRight: () => null }));
jest.mock('../src/store/addToCart', () => ({
  addToCart: (...args: unknown[]) => mockAddToCart(...args),
}));
jest.mock('../src/store/useCartStore', () => ({
  useCartStore: (
    selector: (s: {
      items: typeof mockCartItems;
      incrementItem: typeof mockIncrementItem;
      decrementItem: typeof mockDecrementItem;
    }) => unknown,
  ) =>
    selector({
      items: mockCartItems,
      incrementItem: mockIncrementItem,
      decrementItem: mockDecrementItem,
    }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockCartItems = [];
});

const sampleItem: DealZoneItem = {
  priceHighlight: true,
  promoTag: 'Combo Deals',
  product: {
    id: 'prod-1',
    name: 'Fresh Valencia Oranges',
    localName: '',
    weight: '1 kg',
    price: 59,
    originalPrice: 99,
    rating: 4.5,
    ratingCount: '20',
    imageSeed: 'orange',
    isAvailable: true,
  },
};

describe('Deal Zone UI components', () => {
  it('renders discount badge, yellow price highlight, promo strip, and quick-adds', async () => {
    const onPress = jest.fn();
    const view = await render(<DealProductCard item={sampleItem} width={116} onPress={onPress} />);
    expect(view.getByText('40%')).toBeTruthy();
    expect(view.getByText('OFF')).toBeTruthy();
    expect(view.getByText('₹59')).toBeTruthy();
    expect(view.getByText('99')).toBeTruthy();
    expect(view.getByText('Combo Deals')).toBeTruthy();

    await fireEvent.press(view.getByLabelText('Add Fresh Valencia Oranges to cart'));
    expect(mockAddToCart).toHaveBeenCalledWith(expect.objectContaining({
      id: 'prod-1',
      productId: 'prod-1',
      name: 'Fresh Valencia Oranges',
      price: 59,
      originalPrice: 99,
      isAvailable: true,
    }));
  });

  it('shows quantity stepper once item is in cart', async () => {
    mockCartItems = [{ id: 'prod-1', quantity: 2 }];
    const view = await render(<DealProductCard item={sampleItem} width={116} onPress={jest.fn()} />);
    expect(view.getByText('2')).toBeTruthy();
    await fireEvent.press(view.getByLabelText('Decrease quantity of Fresh Valencia Oranges'));
    expect(mockDecrementItem).toHaveBeenCalledWith('prod-1');
    await fireEvent.press(view.getByLabelText('Increase quantity of Fresh Valencia Oranges'));
    expect(mockIncrementItem).toHaveBeenCalledWith('prod-1');
  });

  it('switches active Deal Zone tab and fires coin tap', async () => {
    const onSelect = jest.fn();
    const tabs: DealZoneSection[] = [
      { id: '1', slug: 'for-you', title: 'FOR YOU', subtitle: null, kind: 'grid_tab', ruleType: 'min_discount', ruleValue: 1, highlightPrice: true, badgeLabel: null, sortIndex: 0, items: [] },
      { id: '2', slug: 'combo-deals', title: 'COMBO DEALS', subtitle: null, kind: 'grid_tab', ruleType: 'min_discount', ruleValue: 15, highlightPrice: false, badgeLabel: 'Combo Deals', sortIndex: 1, items: [] },
    ];
    const tabView = await render(<DealTabsBar tabs={tabs} activeSlug="for-you" onSelect={onSelect} />);
    expect(tabView.getByTestId('deal-tab-for-you').props.accessibilityState.selected).toBe(true);
    await fireEvent.press(tabView.getByTestId('deal-tab-combo-deals'));
    expect(onSelect).toHaveBeenCalledWith('combo-deals');

    const onPressCoin = jest.fn();
    const coinView = await render(
      <OfferCoinsRow
        coins={[{ id: 'c1', label: 'Under ₹99', badgeText: '₹99', iconKey: 'price', targetSlug: 'under-99', enabled: true, sortIndex: 0 }]}
        onPressCoin={onPressCoin}
      />,
    );
    await fireEvent.press(coinView.getByTestId('deal-coin-c1'));
    expect(onPressCoin).toHaveBeenCalledTimes(1);

    const dividerView = await render(<OfferZoneDivider label="Offer Zone" />);
    expect(dividerView.getByText('Offer Zone')).toBeTruthy();
  });

  it('builds fallback Deal Zone rails and tabs from live products sorted by discount', () => {
    const data = buildFallbackDealZone(
      [
        { ...sampleItem.product, id: 'p-1', price: 89, originalPrice: 100 },
        { ...sampleItem.product, id: 'p-2', price: 49, originalPrice: 100 },
        { ...sampleItem.product, id: 'p-3', price: 150, originalPrice: 300 },
      ],
      false,
    );
    expect(data.usingDefaults).toBe(true);
    expect(data.rails.map((r) => r.slug)).toEqual(['under-99', 'pantry-staples', 'this-hours-picks']);
    expect(data.rails[0].items.map((i) => i.product.id)).toEqual(['p-2', 'p-1']);
    expect(data.gridTabs.map((t) => t.slug)).toEqual(['for-you', 'combo-deals', 'exclusive']);
    expect(data.coins).toHaveLength(4);
  });

  it('falls back to /browse/deals when /deal-zone returns 404', async () => {
    mockApiRequest
      .mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'Not found'))
      .mockResolvedValueOnce([{ id: 'live-1', name: 'Live Deal', price: 45, original_price: 90 }]);

    const data = await loadDealZoneData({ latitude: 13.2167, longitude: 74.7469 });
    expect(mockApiRequest).toHaveBeenNthCalledWith(1, '/deal-zone?lat=13.2167&lng=74.7469', expect.objectContaining({ auth: false }));
    expect(mockApiRequest).toHaveBeenNthCalledWith(2, '/browse/deals', expect.objectContaining({ auth: false }));
    expect(data.rails[0].items[0].product.id).toBe('live-1');
  });

  it('returns default shell with needsLocation when /deal-zone returns 404 without a pin', async () => {
    mockApiRequest.mockRejectedValueOnce(new ApiError(404, 'NOT_FOUND', 'Not found'));
    const data = await loadDealZoneData(null);
    expect(data.needsLocation).toBe(true);
    expect(data.coins).toHaveLength(4);
    expect(data.gridTabs).toHaveLength(3);
  });

  it('propagates real server errors instead of swallowing them', async () => {
    mockApiRequest.mockRejectedValueOnce(new ApiError(500, 'SERVER_ERROR', 'Boom'));
    await expect(loadDealZoneData({ latitude: 13.2167, longitude: 74.7469 })).rejects.toThrow('Boom');
  });
});

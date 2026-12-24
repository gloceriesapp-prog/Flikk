import { fireEvent, render } from '@testing-library/react-native';
import { DealProductCard } from '../src/screens/deal-zone/components/DealProductCard';
import { DealTabsBar } from '../src/screens/deal-zone/components/DealTabsBar';
import { OfferCoinsRow } from '../src/screens/deal-zone/components/OfferCoinsRow';
import { OfferZoneDivider } from '../src/screens/deal-zone/components/OfferZoneDivider';
import type { DealZoneItem, DealZoneSection } from '../src/screens/deal-zone/useDealZone';

const mockAddToCart = jest.fn();
const mockIncrementItem = jest.fn();
const mockDecrementItem = jest.fn();
let mockCartItems: { id: string; quantity: number }[] = [];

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
    expect(view.getByText('₹99')).toBeTruthy();
    expect(view.getByText('Combo Deals')).toBeTruthy();

    await fireEvent.press(view.getByTestId('deal-add-prod-1'));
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
    await fireEvent.press(view.getByLabelText('Remove one Fresh Valencia Oranges'));
    expect(mockDecrementItem).toHaveBeenCalledWith('prod-1');
    await fireEvent.press(view.getByLabelText('Add one more Fresh Valencia Oranges'));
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
});

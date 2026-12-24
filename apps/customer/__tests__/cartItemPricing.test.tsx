import { render } from '@testing-library/react-native';
import { CartItemRow } from '../src/screens/cart/components/CartItemRow';
import { useCartStore, type CartItem } from '../src/store/useCartStore';

jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/features/language/content/ContentText', () => ({ ContentText: ({source}:{source:string}) => {
  const { Text } = jest.requireActual('react-native'); return <Text>{source}</Text>;
} }));
jest.mock('../src/store/useWishlistStore', () => ({ useWishlistStore: (select: (state: unknown) => unknown) => select({ isWishlisted: () => false, toggle: jest.fn() }) }));
jest.mock('../src/components/RupeePrice', () => ({ RupeePrice: ({amount, strike, accessibilityLabel}:{amount:number;strike?:boolean;accessibilityLabel?:string}) => {
  const { Text } = jest.requireActual('react-native');
  return <Text accessibilityLabel={accessibilityLabel} style={strike ? {textDecorationLine:'line-through'} : undefined}>₹{amount}</Text>;
} }));
const item: CartItem = { id:'milk', name:'Milk', price:15, originalPrice:20, quantity:2, weight:'500 ml', storeId:'store' };
beforeEach(() => useCartStore.setState({ items:[item] }));

it('shows quantity-adjusted MRP to the left of the selling total and updates both amounts', async () => {
  const view = await render(<CartItemRow item={item} />);
  expect(view.getByLabelText('MRP ₹40')).toHaveStyle({textDecorationLine:'line-through'});
  expect(view.getByText('₹30')).toBeTruthy();
  await view.rerender(<CartItemRow item={{...item,quantity:3}} />);
  expect(view.getByLabelText('MRP ₹60')).toBeTruthy();
  expect(view.getByText('₹45')).toBeTruthy();
});

it.each([undefined, 15, 10, Number.NaN, Number.POSITIVE_INFINITY])('omits invalid or non-discounted MRP %s', async originalPrice => {
  const view = await render(<CartItemRow item={{...item,originalPrice}} />);
  expect(view.queryByLabelText(/^MRP/)).toBeNull();
  expect(view.getByText('₹30')).toBeTruthy();
});

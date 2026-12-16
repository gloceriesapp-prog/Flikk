import { render, screen } from '@testing-library/react-native';
import { CheckoutHeader, type CheckoutHeaderProps } from '../src/screens/cart/components/CheckoutHeader';
import { reopeningTime } from '../src/screens/cart/CartScreen';

const base = { hasItems: true, window: { min: 10, max: 15 }, onBack: jest.fn(), onWishlist: jest.fn() } as unknown as CheckoutHeaderProps;

it('reads the reopening time only from the server message', () => {
  expect(reopeningTime('Ordering is closed. We reopen at 7:00 AM IST.')).toBe('Opens at 7:00 AM');
  expect(reopeningTime('Shop closed')).toBeUndefined();
  expect(reopeningTime(undefined)).toBeUndefined();
});

it('shows the mechanical closed board at the delivery-clock size while closed', async () => {
  await render(<CheckoutHeader {...base} statusLabel="Store closed" closed={{ reopensAt: 'Opens at 7:00 AM' }} />);
  expect(screen.getByLabelText("Sorry, we're closed")).toBeTruthy();
  expect(screen.queryByText('Opens at 7:00 AM')).toBeNull();
  expect(screen.getByTestId('store-closed-board')).toHaveStyle({ width: 74, height: 150 * 74 / 182 });
  expect(screen.queryByText("We're taking a little break!")).toBeNull();
  expect(screen.queryByTestId('checkout-eta-badge')).toBeNull();
});

it('shows no reopening time when none is known', async () => {
  await render(<CheckoutHeader {...base} statusLabel="Store closed" closed={{}} />);
  expect(screen.getByLabelText("Sorry, we're closed")).toBeTruthy();
  expect(screen.queryByText(/Opens at/)).toBeNull();
});

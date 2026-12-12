import { render, screen } from '@testing-library/react-native';
import { CheckoutHeader, type CheckoutHeaderProps } from '../src/screens/cart/components/CheckoutHeader';
import { reopeningTime } from '../src/screens/cart/CartScreen';

const base = { hasItems: true, window: { min: 10, max: 15 }, onBack: jest.fn(), onWishlist: jest.fn() } as unknown as CheckoutHeaderProps;

it('reads the reopening time only from the server message', () => {
  expect(reopeningTime('Ordering is closed. We reopen at 7:00 AM IST.')).toBe('Opens at 7:00 AM');
  expect(reopeningTime('Shop closed')).toBeUndefined();
  expect(reopeningTime(undefined)).toBeUndefined();
});

it('shows the hanging sign instead of the delivery clock while closed', async () => {
  await render(<CheckoutHeader {...base} statusLabel="Store closed" closed={{ reopensAt: 'Opens at 7:00 AM' }} />);
  expect(screen.getByLabelText("Sorry, we're closed. Opens at 7:00 AM")).toBeTruthy();
  expect(screen.getByText('Opens at 7:00 AM')).toBeTruthy();
});

it('shows no reopening time when none is known', async () => {
  await render(<CheckoutHeader {...base} statusLabel="Store closed" closed={{}} />);
  expect(screen.getByLabelText("Sorry, we're closed")).toBeTruthy();
  expect(screen.queryByText(/Opens at/)).toBeNull();
});

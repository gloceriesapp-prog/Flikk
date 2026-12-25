import { render, screen } from '@testing-library/react-native';
import { LiveOrderDot } from '../src/components/BottomNavBar/LiveOrderDot';
import { useSeenOrderStore } from '../src/components/BottomNavBar/useSeenOrderStore';
import { useActiveOrder } from '../src/features/active-order-tracker/useActiveOrder';

jest.mock('../src/features/active-order-tracker/useActiveOrder', () => ({ useActiveOrder: jest.fn() }));
const order = (statusKey: string) => jest.mocked(useActiveOrder).mockReturnValue({ orderId: 'a', statusKey } as never);

beforeEach(() => useSeenOrderStore.setState({ seen: null }));

it('clears once Orders is opened and returns on the next stage', async () => {
  order('packed');
  const view = await render(<LiveOrderDot viewing={false} />);
  expect(screen.getByTestId('live-order-dot')).toBeTruthy();
  await view.rerender(<LiveOrderDot viewing />);
  expect(screen.queryByTestId('live-order-dot')).toBeNull();
  await view.rerender(<LiveOrderDot viewing={false} />);
  expect(screen.queryByTestId('live-order-dot')).toBeNull();
  order('out_for_delivery');
  await view.rerender(<LiveOrderDot viewing={false} />);
  expect(screen.getByTestId('live-order-dot')).toBeTruthy();
});

it('shows nothing without a live order', async () => {
  jest.mocked(useActiveOrder).mockReturnValue(null);
  await render(<LiveOrderDot viewing={false} />);
  expect(screen.queryByTestId('live-order-dot')).toBeNull();
});

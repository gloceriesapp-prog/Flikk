import { act, render } from '@testing-library/react-native';
import type { PurchaseOrder } from '../src/screens/purchase/data';
import { deliveryToRate, RATE_CARD_WINDOW_MS } from '../src/features/active-order-tracker/deliveryToRate';
import { OrderDock } from '../src/features/active-order-tracker/OrderDock';
import { useActiveOrder } from '../src/features/active-order-tracker/useActiveOrder';
import { useDeliveryToRate } from '../src/features/active-order-tracker/useDeliveryToRate';

jest.mock('../src/features/active-order-tracker/useActiveOrder', () => ({ useActiveOrder: jest.fn() }));
jest.mock('../src/features/active-order-tracker/useDeliveryToRate', () => ({ useDeliveryToRate: jest.fn() }));
jest.mock('../src/features/active-order-tracker/ActiveOrderBar', () => ({
  ActiveOrderBar: ({ active }: { active: { orderId: string } }) => jest.requireActual('react').createElement(jest.requireActual('react-native').Text, null, `active:${active.orderId}`),
}));
jest.mock('../src/features/active-order-tracker/RateDeliveryBar', () => ({
  RateDeliveryBar: ({ order }: { order: { orderId: string } }) => jest.requireActual('react').createElement(jest.requireActual('react-native').Text, null, `rate:${order.orderId}`),
}));

const NOW = Date.parse('2026-12-08T10:00:00Z');
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();
const order = (orderId: string, status: PurchaseOrder['status'], deliveredMinutesAgo?: number, isTrip = false) =>
  ({ orderId, status, isTrip, storeName: 'Shop', deliveredAtIso: deliveredMinutesAgo == null ? null : minutesAgo(deliveredMinutesAgo) }) as PurchaseOrder;

describe('deliveryToRate', () => {
  it('offers the newest just-delivered order', () => {
    expect(deliveryToRate([order('a', 'delivered', 1)], NOW, [])?.orderId).toBe('a');
    expect(deliveryToRate([order('old', 'delivered', 10), order('new', 'delivered', 2)], NOW, [])?.orderId).toBe('new');
  });
  it('yields to an order still in flight', () => {
    expect(deliveryToRate([order('a', 'delivered', 1), order('b', 'packed')], NOW, [])).toBeNull();
  });
  it('closes on its own after the window, and stays closed after ×', () => {
    expect(deliveryToRate([order('a', 'delivered', RATE_CARD_WINDOW_MS / 60_000)], NOW, [])).toBeNull();
    expect(deliveryToRate([order('a', 'delivered', 1)], NOW, ['a'])).toBeNull();
  });
  it('skips trips, missing timestamps, cancelled orders and future clocks', () => {
    expect(deliveryToRate([order('t', 'delivered', 1, true)], NOW, [])).toBeNull();
    expect(deliveryToRate([order('x', 'delivered')], NOW, [])).toBeNull();
    expect(deliveryToRate([order('c', 'cancelled', 1)], NOW, [])).toBeNull();
    expect(deliveryToRate([order('f', 'delivered', -5)], NOW, [])).toBeNull();
  });
});

it('shows the live card, swaps to the rate card on delivery, then clears its height', async () => {
  const heights: number[] = [];
  const onHeightChange = (height: number) => heights.push(height);
  jest.mocked(useActiveOrder).mockReturnValue({ orderId: 'o1', isTrip: false, statusKey: 'out_for_delivery', deadlineMs: null, baseMinutes: 20, storeName: 'Shop' });
  jest.mocked(useDeliveryToRate).mockReturnValue(null);
  const view = await render(<OrderDock onHeightChange={onHeightChange} />);
  expect(view.getByText('active:o1')).toBeTruthy();

  jest.mocked(useActiveOrder).mockReturnValue(null);
  jest.mocked(useDeliveryToRate).mockReturnValue(order('o1', 'delivered', 0));
  await act(async () => view.rerender(<OrderDock onHeightChange={onHeightChange} />));
  expect(view.queryByText('active:o1')).toBeNull();
  expect(view.getByText('rate:o1')).toBeTruthy();

  jest.mocked(useDeliveryToRate).mockReturnValue(null);
  await act(async () => view.rerender(<OrderDock onHeightChange={onHeightChange} />));
  expect(view.queryByText(/o1/)).toBeNull();
  expect(heights.at(-1)).toBe(0);
});

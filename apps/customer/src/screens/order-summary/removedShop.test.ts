import { buildOrderSummary } from './data';
import type { ApiTrip } from '../../api/trips';

const leg = (id: string, price: number, declined?: string) => ({
  id, order_number: id, status: declined ? 'cancelled' : 'placed', item_total: price, delivery_fee: 0, total: price, discount_amount: 0,
  payment_method: 'cod', provider_payment_id: null, placed_at: '2026-12-26T10:00:00Z', refund_status: 'none', leg_declined_at: declined ?? null,
  stores: { name: id }, order_items: [{ id: `${id}-item`, product_id: id, quantity: 1, unit_price_at_order: price }],
});

it('bills only what is still coming after a shop is removed', () => {
  const trip = { id: 't', item_total: 250, delivery_fee: 45, handling_fee: 0, discount_amount: 0, total: 295, removed_amount: '220.00',
    provider_payment_id: null, created_at: '2026-12-26T10:00:00Z', orders: [leg('grocer', 30), leg('fish', 220, '2026-12-26T10:05:00Z')] } as unknown as ApiTrip;
  const summary = buildOrderSummary(undefined, trip)!;
  expect(summary.items.map((item) => item.storeName)).toEqual(['grocer']);
  expect(summary.ourPrice).toBe(30);
  expect(summary.total).toBe(75);
});

it('shows only the discount that was really used', () => {
  const trip = { id: 't', item_total: 250, delivery_fee: 45, handling_fee: 0, discount_amount: 200, total: 95, removed_amount: 50,
    provider_payment_id: null, created_at: '2026-12-26T10:00:00Z', orders: [leg('grocer', 30), leg('fish', 220, '2026-12-26T10:05:00Z')] } as unknown as ApiTrip;
  expect(buildOrderSummary(undefined, trip)).toMatchObject({ ourPrice: 30, discount: 30, total: 45 });
});

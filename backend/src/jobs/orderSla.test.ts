import { beforeEach, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
const send = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const dispatch = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { expo_push_token: 'ExponentPushToken[r]', users: { expo_push_token: 'ExponentPushToken[s]' } } }) }) }) }) } }));
vi.mock('../lib/pushNotifications.js', async (orig) => ({ ...(await orig<typeof import('../lib/pushNotifications.js')>()), sendPushNotification: send }));
vi.mock('../lib/riderDispatch.js', () => ({ triggerDispatch: dispatch }));
vi.mock('../lib/notifications.js', () => ({ createNotification: vi.fn() }));
vi.mock('../stores/pushRecipients.js', () => ({ storePushRecipients: async (_s: string, owner: string | null) => (owner ? [owner] : []) }));
import { ORDER_SLA_BATCH, riderCancelMessage, runOrderSla, runOrderSlaPass, storeCancelMessage, type OrderSlaPass } from './orderSla.js';
import { queues } from '../workers/jobs.js';

beforeEach(() => vi.clearAllMocks());
const empty: OrderSlaPass = { mode: 'enforce', prompted: [], reassigned: [], would_cancel: [], cancelled: [], overdue: [] };

it('words the store message by who pays: paid unless the store never packed', () => {
  expect(storeCancelMessage({ order_id: 'a', order_number: 'GL-12', reason: 'no_rider', store_paid: true }).body)
    .toBe("Order #GL-12 was cancelled: no rider was available in time. Don't hand it over. You'll still be paid for this order.");
  expect(storeCancelMessage({ order_id: 'a', order_number: 'GL-12', reason: 'store_not_packed', store_paid: false }).body)
    .toBe("Order #GL-12 was cancelled: it was not packed in time. Don't hand it over. This order won't be paid.");
  expect(riderCancelMessage({ order_id: 'a', order_number: 'GL-12' }).body).toBe("Order #GL-12 is cancelled. Don't pick it up.");
});

it('tells the store and the rider about an SLA cancel', async () => {
  rpc.mockResolvedValue({ data: { ...empty, cancelled: [{ order_id: 'o1', order_number: 'GL-1', trip_id: null, store_id: 's1', rider_id: 'r1', reason: 'rider_no_pickup', store_paid: true }] }, error: null });
  await runOrderSlaPass();
  expect(rpc).toHaveBeenCalledWith('run_order_sla', { p_limit: ORDER_SLA_BATCH });
  const bodies = send.mock.calls.map(c => c[2]);
  expect(bodies).toContain("Order #GL-1 was cancelled: the rider did not pick it up in time. Don't hand it over. You'll still be paid for this order.");
  expect(bodies).toContain("Order #GL-1 is cancelled. Don't pick it up.");
});

it('alert-only records reach no store, rider or dispatch', async () => {
  rpc.mockResolvedValue({ data: { ...empty, mode: 'alert_only', would_cancel: [{ order_id: 'o1', order_number: 'GL-1', store_id: 's1', stage: 2, reason: 'no_rider', minutes_late: 3 }] }, error: null });
  await runOrderSlaPass();
  expect(send).not.toHaveBeenCalled();
  expect(dispatch).not.toHaveBeenCalled();
});

it('re-offers an order a rider held too long and tells that rider', async () => {
  rpc.mockResolvedValue({ data: { ...empty, reassigned: [{ order_id: 'o1', order_number: 'GL-1', store_id: 's1', previous_rider_id: 'r1' }] }, error: null });
  await runOrderSlaPass();
  expect(dispatch).toHaveBeenCalledWith({ id: 'o1', store_id: 's1' });
  expect(send.mock.calls[0][1]).toBe('Order reassigned');
});

it('surfaces failures, batches, and is registered', async () => {
  rpc.mockResolvedValueOnce({ data: null, error: new Error('lock timeout') });
  await expect(runOrderSlaPass()).rejects.toThrow('lock timeout');
  const full = vi.fn().mockResolvedValue({ ...empty, would_cancel: Array(ORDER_SLA_BATCH).fill({}) });
  expect(await runOrderSla(() => false, full)).toEqual({ more: true });
  expect(await runOrderSla(() => false, vi.fn().mockResolvedValue(empty))).toEqual({ more: false });
  const stopped = vi.fn();
  expect(await runOrderSla(() => true, stopped)).toEqual({ more: false });
  expect(stopped).not.toHaveBeenCalled();
  expect(queues.orderSla).toBeTypeOf('function');
});

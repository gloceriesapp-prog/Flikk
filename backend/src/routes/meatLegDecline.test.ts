import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response } from 'express';

const db = vi.hoisted(() => ({ order: {} as Record<string, unknown>, rpc: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: {
  rpc: db.rpc,
  from: () => {
    const builder = { select: () => builder, eq: () => builder, single: () => Promise.resolve({ data: db.order, error: null }) };
    return builder;
  },
} }));
vi.mock('../stores/access.js', () => ({ resolveStoreAccess: vi.fn().mockResolvedValue({ storeId: 'store-a' }) }));
vi.mock('../orders/deliveryCodes.js', () => ({ completeDelivery: vi.fn(), verifyDelivery: vi.fn() }));
vi.mock('../orders/deliveredPush.js', () => ({ notifyStoresOfDelivery: vi.fn() }));
vi.mock('../lib/riderDispatch.js', () => ({ triggerDispatch: vi.fn(), notifyRiderOrderPacked: vi.fn() }));
vi.mock('../lib/pushNotifications.js', () => ({ sendPushNotification: vi.fn(), sendPushNotifications: vi.fn(), embeddedPushToken: vi.fn(), riderAssignmentPush: vi.fn() }));
vi.mock('../lib/notifications.js', () => ({ createNotification: vi.fn() }));
import { ordersRouter } from './orders.js';

const handler = ordersRouter.stack.find(l => l.route?.path === '/:id/status')!.route!.stack.at(-1)!.handle as RequestHandler;
async function cancel(role: string) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  const next = vi.fn();
  await handler({ params: { id: 'leg-fish' }, body: { status: 'cancelled', reason: 'No fish today' }, user: { id: 'user-1', role } } as unknown as Request, res, next);
  return { res, err: next.mock.calls[0]?.[0] as { code?: string } | undefined };
}
const called = () => db.rpc.mock.calls.map(c => c[0]);

beforeEach(() => {
  vi.clearAllMocks();
  db.order = { id: 'leg-fish', status: 'placed', store_id: 'store-a', rider_id: 'user-1', customer_id: 'c1', trip_id: 'trip-1', payment_method: 'online', provider_payment_id: 'pay_1', total: 220 };
});

it('removes only the meat shop when the database allows it', async () => {
  db.rpc.mockResolvedValue({ data: { outcome: 'declined' }, error: null });
  const { res, err } = await cancel('store_owner');
  expect(err).toBeUndefined();
  expect(db.rpc).toHaveBeenCalledWith('decline_meat_trip_leg', { p_order: 'leg-fish', p_reason: 'No fish today', p_actor_role: 'store_owner' });
  expect(called()).not.toContain('cancel_trip_from_leg');
  expect(res.json).toHaveBeenCalledWith(db.order);
});

it('cancels the whole trip as before when the shop cannot be removed alone', async () => {
  db.rpc.mockImplementation((name: string) => Promise.resolve({ data: { outcome: name === 'decline_meat_trip_leg' ? 'not_applicable' : 'cancelled' }, error: null }));
  expect((await cancel('store_owner')).err).toBeUndefined();
  expect(called()).toEqual(['decline_meat_trip_leg', 'cancel_trip_from_leg']);
});

it('does not fall back to cancelling everything when the removal fails', async () => {
  db.rpc.mockResolvedValue({ data: null, error: new Error('lock timeout') });
  expect((await cancel('store_owner')).err).toBeDefined();
  expect(called()).toEqual(['decline_meat_trip_leg']);
});

it('never removes a single shop for a rider or admin cancel', async () => {
  db.rpc.mockResolvedValue({ data: { outcome: 'cancelled' }, error: null });
  db.order.status = 'packed';
  await cancel('admin');
  expect(called()).toEqual(['cancel_trip_from_leg']);
});

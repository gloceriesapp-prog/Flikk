import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response, Router } from 'express';

const db = vi.hoisted(() => ({
  order: null as Record<string, unknown> | null,
  placedSiblings: [] as { id: string }[],
  updateResult: { data: null as unknown, error: null as unknown },
  rpc: vi.fn(),
  updates: [] as unknown[],
  verifyDelivery: vi.fn(),
  // Answers for successive order reads; falls back to `order`.
  reads: [] as Record<string, unknown>[],
  readError: null as { code: string } | null,
  notifyStores: vi.fn(),
}));
vi.mock('../db/supabase.js', () => ({ supabase: {
  rpc: db.rpc,
  from: () => {
    let mode: 'read' | 'siblings' | 'update' = 'read';
    const builder = {
      select: (cols?: string) => { if (mode !== 'update' && cols === 'id') mode = 'siblings'; return builder; },
      update: (patch: unknown) => { mode = 'update'; db.updates.push(patch); return builder; },
      eq: () => builder,
      neq: () => builder,
      is: () => builder,
      limit: () => Promise.resolve({ data: db.placedSiblings, error: null }),
      single: () => db.readError ? Promise.resolve({ data: null, error: db.readError })
        : Promise.resolve({ data: db.reads.shift() ?? db.order, error: db.order ? null : { code: 'PGRST116' } }),
      maybeSingle: () => Promise.resolve(mode === 'update' ? db.updateResult : { data: db.order, error: null }),
    };
    return builder;
  },
} }));
vi.mock('../orders/deliveryCodes.js', () => ({ completeDelivery: vi.fn(), verifyDelivery: db.verifyDelivery }));
vi.mock('../orders/deliveredPush.js', () => ({ notifyStoresOfDelivery: db.notifyStores }));
vi.mock('../lib/riderDispatch.js', () => ({ triggerDispatch: vi.fn().mockResolvedValue(undefined), notifyRiderOrderPacked: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../lib/pushNotifications.js', () => ({ sendPushNotification: vi.fn(), sendPushNotifications: vi.fn(), embeddedPushToken: vi.fn(), riderAssignmentPush: (orderId: string | null) => ({ channelId: 'offers', priority: 'high', data: { type: 'assignment', orderId } }) }));
vi.mock('../lib/notifications.js', () => ({ createNotification: vi.fn() }));
import { ordersRouter } from './orders.js';
import { adminRouter } from './admin.js';

function handler(router: Router, path: string): RequestHandler {
  return router.stack.find(l => l.route?.path === path)!.route!.stack.at(-1)!.handle as RequestHandler;
}
async function call(router: Router, path: string, req: Partial<Request>) {
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
  const next = vi.fn();
  await handler(router, path)(req as Request, res, next);
  return { res, err: next.mock.calls[0]?.[0] as { status?: number; code?: string } | undefined };
}
const rider = { id: 'rider-1', role: 'rider' };
const leg = { id: 'leg-a', status: 'packed', store_id: 'store-a', rider_id: 'rider-1', customer_id: 'c1', trip_id: 'trip-1', payment_method: 'cod', provider_payment_id: null };
const patchStatus = (body: Record<string, unknown>) =>
  call(ordersRouter, '/:id/status', { params: { id: 'leg-a' }, body, user: rider } as unknown as Partial<Request>);

beforeEach(() => {
  vi.clearAllMocks();
  db.order = { ...leg };
  db.placedSiblings = [];
  db.updateResult = { data: { ...leg, status: 'out_for_delivery' }, error: null };
  db.updates = [];
  db.reads = [];
  db.readError = null;
});

it('refuses picking up a trip leg while another shop in the trip has not packed', async () => {
  db.placedSiblings = [{ id: 'leg-b' }];
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409, code: 'TRIP_NOT_READY' });
  expect(db.updates).toHaveLength(0);
});

it('maps the database pickup guard to the same 409', async () => {
  db.updateResult = { data: null, error: { code: 'P0409' } };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409, code: 'TRIP_NOT_READY' });
});

it('refuses pickup of an order the rider took early while the store is still packing', async () => {
  db.order = { ...leg, trip_id: null, status: 'placed' };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409 });
  expect(db.updates).toHaveLength(0);
});

it('picks up once every sibling has packed', async () => {
  const { err, res } = await patchStatus({ status: 'out_for_delivery' });
  expect(err).toBeUndefined();
  expect(db.updates).toHaveLength(1);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'out_for_delivery' }));
});

it('sends the earned pushes only from the call that actually delivered', async () => {
  db.order = { ...leg, status: 'out_for_delivery' };
  db.verifyDelivery.mockResolvedValue({ order: { ...leg, status: 'delivered' }, replayed: false });
  // One slide, no customer code (migration 20261204130000).
  expect((await patchStatus({ status: 'delivered' })).err).toBeUndefined();
  expect(db.verifyDelivery).toHaveBeenCalledWith('leg-a', expect.any(String));
  expect(db.notifyStores).toHaveBeenCalledWith(expect.objectContaining({ id: 'leg-a', trip_id: 'trip-1' }), expect.objectContaining({ status: 'delivered' }));
  db.notifyStores.mockClear();
  db.verifyDelivery.mockResolvedValue({ order: { ...leg, status: 'delivered' }, replayed: true });
  expect((await patchStatus({ status: 'delivered' })).err).toBeUndefined();
  expect(db.notifyStores).not.toHaveBeenCalled();
});

it('answers a repeated pickup from the same rider without writing again', async () => {
  db.order = { ...leg, status: 'out_for_delivery' };
  const { err, res } = await patchStatus({ status: 'out_for_delivery' });
  expect(err).toBeUndefined();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ id: 'leg-a', status: 'out_for_delivery' }));
  expect(db.updates).toHaveLength(0);
});

it('answers a repeated delivery failure without failing the trip again', async () => {
  db.order = { ...leg, status: 'failed' };
  const { err, res } = await patchStatus({ status: 'failed', reason: 'customer_unreachable' });
  expect(err).toBeUndefined();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
  expect(db.rpc).not.toHaveBeenCalled();
  expect(db.updates).toHaveLength(0);
});

it("does not treat another rider's order as a repeat", async () => {
  db.order = { ...leg, status: 'out_for_delivery', rider_id: 'rider-2' };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409, code: 'INVALID_TRANSITION' });
});

it('still refuses a pickup after the order was delivered', async () => {
  db.order = { ...leg, status: 'delivered' };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409, code: 'INVALID_TRANSITION' });
});

it('reports the order as changed when the guarded write misses and it is not where the rider asked', async () => {
  db.updateResult = { data: null, error: null };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toMatchObject({ status: 409, code: 'ORDER_CHANGED' });
});

it('answers with the order when an identical report lands during the write', async () => {
  db.reads = [{ ...leg }, { ...leg, status: 'out_for_delivery' }];
  db.updateResult = { data: null, error: null };
  const { err, res } = await patchStatus({ status: 'out_for_delivery' });
  expect(err).toBeUndefined();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'out_for_delivery' }));
});

it('answers with the failed order when the trip was already failed by an identical report', async () => {
  db.reads = [{ ...leg, status: 'out_for_delivery' }, { ...leg, status: 'failed' }];
  db.rpc.mockResolvedValue({ data: null, error: { code: 'P0001' } });
  const { err, res } = await patchStatus({ status: 'failed', reason: 'customer_unreachable' });
  expect(err).toBeUndefined();
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'failed' }));
});

it('passes database faults through so the app keeps the step', async () => {
  db.readError = { code: '57014' };
  expect((await patchStatus({ status: 'out_for_delivery' })).err).toEqual({ code: '57014' });
  db.readError = null;
  db.order = { ...leg, status: 'out_for_delivery' };
  db.rpc.mockResolvedValue({ data: null, error: { code: '40P01' } });
  expect((await patchStatus({ status: 'failed', reason: 'customer_unreachable' })).err).toEqual({ code: '40P01' });
});

it('admin cannot assign a single trip leg; the whole trip must be assigned', async () => {
  db.order = { trip_id: 'trip-1' };
  const { err } = await call(adminRouter, '/orders/:id/assign-rider', { params: { id: 'leg-a' }, body: { rider_id: 'rider-2' } } as unknown as Partial<Request>);
  expect(err).toMatchObject({ status: 409, code: 'TRIP_ASSIGNMENT_REQUIRED' });
  expect(db.updates).toHaveLength(0);
});

it('admin trip assignment goes through the locked RPC and refuses a trip owned by another rider', async () => {
  db.rpc.mockResolvedValue({ data: null, error: { code: 'P0409' } });
  const req = { params: { id: 'trip-1' }, body: { rider_id: 'rider-2' } } as unknown as Partial<Request>;
  expect((await call(adminRouter, '/trips/:id/assign-rider', req)).err).toMatchObject({ status: 409, code: 'TRIP_HAS_RIDER' });
  // enforce_rider_capacity (migration 113) refuses a rider at the admin's limit.
  db.rpc.mockResolvedValue({ data: null, error: { code: 'P0429' } });
  expect((await call(adminRouter, '/trips/:id/assign-rider', req)).err).toMatchObject({ status: 409, code: 'RIDER_AT_CAPACITY' });
  expect(db.rpc).toHaveBeenCalledWith('assign_trip_rider', { p_trip: 'trip-1', p_rider: 'rider-2' });
  db.rpc.mockResolvedValue({ data: [{ id: 'leg-a' }, { id: 'leg-b' }], error: null });
  const { err, res } = await call(adminRouter, '/trips/:id/assign-rider', req);
  expect(err).toBeUndefined();
  expect(res.json).toHaveBeenCalledWith([{ id: 'leg-a' }, { id: 'leg-b' }]);
});

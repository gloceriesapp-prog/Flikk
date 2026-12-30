import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response } from 'express';

// A store must never receive the customer's details or prices from the shared
// order routes.
const db = vi.hoisted(() => ({
  row: {} as Record<string, unknown>,
  storeRow: null as Record<string, unknown> | null,
  updates: 0,
  access: vi.fn(),
}));
vi.mock('../db/supabase.js', () => ({ supabase: {
  rpc: vi.fn().mockResolvedValue({ data: { outcome: 'cancelled' }, error: null }),
  from: () => {
    let columns = '';
    let updating = false;
    const builder = {
      select: (cols = '*') => { columns = cols; return builder; },
      update: () => { updating = true; db.updates += 1; return builder; },
      eq: () => builder,
      neq: () => builder,
      limit: () => Promise.resolve({ data: [], error: null }),
      single: () => Promise.resolve({ data: db.row, error: null }),
      maybeSingle: () => Promise.resolve({
        data: columns.startsWith('id, order_number') ? db.storeRow : updating ? { ...db.row, status: 'packed' } : db.row,
        error: null,
      }),
    };
    return builder;
  },
} }));
vi.mock('../stores/access.js', () => ({ resolveStoreAccess: db.access }));
vi.mock('../orders/deliveryCodes.js', () => ({ completeDelivery: vi.fn(), verifyDelivery: vi.fn() }));
vi.mock('../orders/deliveredPush.js', () => ({ notifyStoresOfDelivery: vi.fn() }));
vi.mock('../lib/riderDispatch.js', () => ({ triggerDispatch: vi.fn().mockResolvedValue(undefined), notifyRiderOrderPacked: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../lib/pushNotifications.js', () => ({ sendPushNotification: vi.fn(), sendPushNotifications: vi.fn(), embeddedPushToken: vi.fn(), riderAssignmentPush: vi.fn() }));
vi.mock('../lib/notifications.js', () => ({ createNotification: vi.fn() }));
import { ordersRouter } from './orders.js';

async function call(path: string, method: 'get' | 'patch', req: Record<string, unknown>) {
  const route = ordersRouter.stack.find((layer) => layer.route?.path === path
    && (layer.route as unknown as { methods: Record<string, boolean> }).methods[method])!.route!;
  const res = { json: vi.fn(), set: vi.fn(), status: vi.fn().mockReturnThis() };
  const next = vi.fn();
  await (route.stack.at(-1)!.handle as RequestHandler)(req as unknown as Request, res as unknown as Response, next);
  return { body: res.json.mock.calls[0]?.[0] as Record<string, unknown> | undefined, error: next.mock.calls[0]?.[0] as { status?: number } | undefined };
}

const owner = { id: 'owner-1', role: 'store_owner' };
const pack = () => call('/:id/status', 'patch', { params: { id: 'o1' }, body: { status: 'packed' }, user: owner });

beforeEach(() => {
  db.updates = 0;
  db.access.mockResolvedValue({ storeId: 'store-a' });
  db.row = {
    id: 'o1', status: 'placed', store_id: 'store-a', rider_id: null, customer_id: 'c1', trip_id: null,
    payment_method: 'cod', provider_payment_id: null, total: 150,
    delivery_address_at_order: { recipient_name: 'Test Person', recipient_phone: '+910000000000' },
  };
  db.storeRow = { id: 'o1', status: 'packed', total: 150, item_total: 120, store_item_total: 100, order_items: [] };
});

it('does not give a store the shared order detail', async () => {
  const { body, error } = await call('/:id', 'get', { params: { id: 'o1' }, user: owner });
  expect(error).toMatchObject({ status: 404 });
  expect(body).toBeUndefined();
});

it('answers a store status change with the store view of the order', async () => {
  const { body } = await pack();
  expect(body).toMatchObject({ id: 'o1', status: 'packed', total: 100, item_total: 100 });
  expect(JSON.stringify(body)).not.toMatch(/recipient|delivery_address_at_order|customer_id|store_item_total/);
});

it('gives a store the same view after cancelling one shop of a trip', async () => {
  db.row.trip_id = 'trip-1';
  db.storeRow = { id: 'o1', status: 'cancelled', total: 150, item_total: 120, store_item_total: 100, order_items: [] };
  const { body } = await call('/:id/status', 'patch', { params: { id: 'o1' }, body: { status: 'cancelled' }, user: owner });
  expect(body).toMatchObject({ status: 'cancelled', total: 100 });
  expect(JSON.stringify(body)).not.toMatch(/recipient|delivery_address_at_order|customer_id/);
});

it('refuses another shop\'s order', async () => {
  db.access.mockResolvedValue(null);
  const { body, error } = await pack();
  expect(error).toMatchObject({ status: 403 });
  expect(body).toBeUndefined();
  expect(db.updates).toBe(0);
});

it('still succeeds, with only id and status, when the store view cannot be read', async () => {
  db.storeRow = null;
  const { body, error } = await pack();
  expect(error).toBeUndefined();
  expect(body).toEqual({ id: 'o1', status: 'packed' });
});

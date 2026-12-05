import { beforeEach, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../db/supabase.js', () => ({ supabase: { rpc: db.rpc } }));

import { completeDelivery, verifyDelivery } from './deliveryCodes.js';

beforeEach(() => db.rpc.mockReset());

it('completes a delivery with no customer code', async () => {
  db.rpc.mockResolvedValue({ data: { accepted: true, replayed: false, order: { id: 'o1', status: 'delivered' } }, error: null });
  await expect(verifyDelivery('o1', 'rider-1')).resolves.toEqual({ order: { id: 'o1', status: 'delivered' }, replayed: false });
  expect(db.rpc).toHaveBeenCalledWith('complete_rider_delivery', { p_order: 'o1', p_rider: 'rider-1' });
});

it('reports a replay so delivery side effects are not repeated', async () => {
  db.rpc.mockResolvedValue({ data: { accepted: true, replayed: true, order: { id: 'o1' } }, error: null });
  await expect(completeDelivery('o1', 'rider-1')).resolves.toEqual({ id: 'o1' });
  expect((await verifyDelivery('o1', 'rider-1')).replayed).toBe(true);
});

it('refuses an order that is not this rider’s or not out for delivery', async () => {
  db.rpc.mockResolvedValue({ data: { accepted: false, error: 'ORDER_CHANGED' }, error: null });
  await expect(verifyDelivery('o1', 'rider-1')).rejects.toMatchObject({ status: 409, code: 'ORDER_CHANGED' });
  db.rpc.mockResolvedValue({ data: { accepted: false, error: 'ORDER_NOT_FOUND' }, error: null });
  await expect(verifyDelivery('o1', 'rider-2')).rejects.toMatchObject({ status: 404, code: 'ORDER_NOT_FOUND' });
});

it('passes database errors through', async () => {
  db.rpc.mockResolvedValue({ data: null, error: new Error('db down') });
  await expect(verifyDelivery('o1', 'rider-1')).rejects.toThrow('db down');
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
const rpc = vi.hoisted(() => vi.fn());
const ringRows = vi.hoisted(() => vi.fn());
vi.mock('../db/supabase.js', () => ({ supabase: { rpc, from: () => ({ select: () => ({ in: () => ({ eq: ringRows }) }) }) } }));
import { enqueueAcceptReminders, merchantAlert, merchantMessage, runMerchantOrderNotifications, runMerchantOrderReceipts } from './merchantOrders.js';
const job = { id: 'event-1', order_id: 'order-1', user_id: 'owner-1', lease_token: 'lease-1', attempts: 1, ticket_id: null, token: 'ExpoPushToken[owner]', amount: 14.5 };
function result(data: unknown) { return { data, error: null }; }
beforeEach(() => { vi.restoreAllMocks(); rpc.mockReset(); ringRows.mockReset().mockResolvedValue({ data: [], error: null }); });
function outcome() { return rpc.mock.calls.find(call => call[0] === 'finish_merchant_order_push')?.[1]; }
describe('merchant alert outbox', () => {
  it('persists accepted Expo tickets and stable navigation IDs', async () => {
    rpc.mockResolvedValueOnce(result([job])).mockResolvedValue(result(true));
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] })));
    await runMerchantOrderNotifications();
    expect(outcome()).toMatchObject({ p_outcome: 'ticket', p_ticket: 'ticket-1', p_lease: 'lease-1' });
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)[0]).toMatchObject({ channelId: 'orders', priority: 'high', data: { orderId: 'order-1', notificationId: 'event-1' } });
  });
  it('tells the store about a scheduled order quietly while closed, and rings when open, at opening and before the slot', async () => {
    const slot = { deliver_from: '2026-12-09T04:30:00Z', deliver_until: '2026-12-09T05:30:00Z' };
    expect(merchantAlert({ kind: 'new', store_open: false, ...slot })).toMatchObject({ title: 'Scheduled order received', channelId: 'default' });
    expect(merchantAlert({ kind: 'new', store_open: false, ...slot })).not.toHaveProperty('sound');
    expect(merchantAlert({ kind: 'new', store_open: true, ...slot })).toMatchObject({ title: 'New scheduled order', channelId: 'orders', sound: 'default' });
    expect(merchantAlert({ kind: 'store_open', store_open: true, ...slot })).toMatchObject({ title: 'Scheduled order waiting', channelId: 'orders' });
    expect(merchantAlert({ kind: 'store_open', store_open: true, ...slot }).body).toMatch(/10:00.*11:00/i);
    expect(merchantAlert({ kind: 'slot_reminder', store_open: true, ...slot })).toMatchObject({ title: 'Pack scheduled order', channelId: 'orders' });
    // Quick orders, and an older database without these fields, ring as before.
    expect(merchantAlert({ kind: 'new', store_open: true })).toMatchObject({ title: 'New order received', channelId: 'orders' });
    expect(merchantAlert({})).toMatchObject({ title: 'New order received', channelId: 'orders' });
    rpc.mockResolvedValueOnce(result([{ ...job, kind: 'new', store_open: false, ...slot }])).mockResolvedValue(result(true));
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] })));
    await runMerchantOrderNotifications();
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)[0]).toMatchObject({ title: 'Scheduled order received', channelId: 'default', data: { type: 'new_order', orderId: 'order-1' } });
  });
  it('sends a data-only ring to builds that loop an alarm, and the normal alert to the rest', async () => {
    const ring = merchantMessage(job, true);
    expect(ring).toEqual({ to: job.token, priority: 'high', ttl: 600,
      data: { type: 'order_ring', orderId: 'order-1', notificationId: 'event-1', ringTitle: 'New order received', ringBody: 'Open Gloceries Partner to review the new order.' } });
    // Expo shows a data push itself when data carries a title.
    expect(ring.data).not.toHaveProperty('title');
    expect(merchantMessage(job, false)).toMatchObject({ title: 'New order received', channelId: 'orders', data: { type: 'new_order' } });
    const slot = { deliver_from: '2026-12-09T04:30:00Z', deliver_until: '2026-12-09T05:30:00Z' };
    expect(merchantMessage({ ...job, kind: 'store_open', store_open: true, ...slot }, true).data.type).toBe('order_ring');
    // The closed-shop note and the pack reminder never ring.
    expect(merchantMessage({ ...job, kind: 'new', store_open: false, ...slot }, true)).toMatchObject({ channelId: 'default', data: { type: 'new_order' } });
    expect(merchantMessage({ ...job, kind: 'slot_reminder', store_open: true, ...slot }, true)).toMatchObject({ title: 'Pack scheduled order', data: { type: 'new_order' } });

    rpc.mockResolvedValueOnce(result([job, { ...job, id: 'event-2', user_id: 'owner-2' }])).mockResolvedValue(result(true));
    ringRows.mockResolvedValue({ data: [{ id: 'owner-1' }], error: null });
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] })));
    await runMerchantOrderNotifications();
    const sent = fetch.mock.calls.map(call => JSON.parse(call[1]!.body as string)[0]);
    expect(sent.find(m => m.data.notificationId === 'event-1').data.type).toBe('order_ring');
    expect(sent.find(m => m.data.notificationId === 'event-2')).toMatchObject({ title: 'New order received', data: { type: 'new_order' } });
  });
  it('reminds the store about an unanswered order before it lapses, ringing on ring builds', async () => {
    expect(merchantAlert({ kind: 'accept_reminder', store_open: true })).toMatchObject({ title: 'Order still waiting', channelId: 'orders', sound: 'default' });
    expect(merchantMessage({ ...job, kind: 'accept_reminder', store_open: true }, false)).toMatchObject({ title: 'Order still waiting', data: { type: 'new_order' } });
    expect(merchantMessage({ ...job, kind: 'accept_reminder', store_open: true }, true).data.type).toBe('order_ring');
  });

  it('enqueues accept reminders, and skips quietly before the migration exists', async () => {
    rpc.mockResolvedValueOnce(result(3));
    await expect(enqueueAcceptReminders()).resolves.toEqual({ more: false });
    expect(rpc).toHaveBeenLastCalledWith('enqueue_accept_reminders', { p_limit: 100 });
    rpc.mockResolvedValueOnce({ data: null, error: { code: 'PGRST202', message: 'missing' } });
    await expect(enqueueAcceptReminders()).resolves.toEqual({ more: false });
    rpc.mockResolvedValueOnce({ data: null, error: { code: '57014', message: 'timeout' } });
    await expect(enqueueAcceptReminders()).rejects.toMatchObject({ code: '57014' });
  });

  it('falls back to normal alerts when the ring flag cannot be read', async () => {
    rpc.mockResolvedValueOnce(result([job])).mockResolvedValue(result(true));
    ringRows.mockResolvedValue({ data: null, error: { code: '42703' } });
    const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] })));
    await runMerchantOrderNotifications();
    expect(JSON.parse(fetch.mock.calls[0]![1]!.body as string)[0]).toMatchObject({ title: 'New order received', data: { type: 'new_order' } });
  });
  it('retains failures for bounded database retries', async () => {
    rpc.mockResolvedValueOnce(result([job])).mockResolvedValue(result(true));
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await runMerchantOrderNotifications();
    expect(outcome()).toMatchObject({ p_outcome: 'retry', p_lease: 'lease-1' });
  });
  it('clears only the unregistered token using a fenced outcome', async () => {
    rpc.mockResolvedValueOnce(result([job])).mockResolvedValue(result(true));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] })));
    await runMerchantOrderNotifications();
    expect(outcome()).toMatchObject({ p_outcome: 'dead', p_token: job.token });
  });
  it('retries registration without issuing a provider request until the order expires', async () => {
    rpc.mockResolvedValueOnce(result([{ ...job, token: null }])).mockResolvedValue(result(true));
    const fetch = vi.spyOn(globalThis, 'fetch');
    await runMerchantOrderNotifications();
    expect(fetch).not.toHaveBeenCalled();
    expect(outcome()).toMatchObject({ p_outcome: 'retry' });
  });
  it('never turns a receipt outage into a duplicate send', async () => {
    rpc.mockResolvedValueOnce(result([{ ...job, ticket_id: 'ticket-1' }])).mockResolvedValue(result(true));
    const fetch = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
    await runMerchantOrderReceipts();
    expect(fetch.mock.calls[0]![0]).toContain('getReceipts');
    expect(outcome()).toMatchObject({ p_outcome: 'receipt_pending' });
  });
  it('marks final provider receipts confirmed', async () => {
    rpc.mockResolvedValueOnce(result([{ ...job, ticket_id: 'ticket-1' }])).mockResolvedValue(result(true));
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: { 'ticket-1': { status: 'ok' } } })));
    await runMerchantOrderReceipts();
    expect(outcome()).toMatchObject({ p_outcome: 'confirmed' });
  });
  it('leaves failed ticket persistence leased instead of recording a normal provider failure', async () => {
    rpc.mockResolvedValueOnce(result([job])).mockResolvedValue({ error: new Error('db offline') });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ data: [{ status: 'ok', id: 'ticket-1' }] })));
    await expect(runMerchantOrderNotifications()).rejects.toThrow('db offline');
    expect(rpc.mock.calls.filter(call => call[0] === 'finish_merchant_order_push')).toHaveLength(1);
  });
});

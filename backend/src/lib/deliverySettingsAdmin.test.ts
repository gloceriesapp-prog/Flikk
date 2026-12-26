import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ authenticated: true, from: vi.fn(), update: vi.fn(), eq: vi.fn(), error: null as unknown }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => mocks.authenticated ? { actor: { id: 'admin', email: 'nishalpoojary810@gmail.com' }, denied: null } : { actor: null, denied: new Response(JSON.stringify({ error: 'Sign in to continue.' }), { status: 401 }) } }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: mocks.from } }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
import { GET, PATCH } from '../../../apps/admin/src/app/api/delivery-settings/route';

const body = { estimatedDeliveryMinutes: 30, flatDeliveryFee: 25, freeDeliveryEnabled: false,
  freeDeliveryThreshold: 199, handlingFee: 5 };
const request = (value: unknown) => new Request('http://localhost/api/delivery-settings', {
  method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value),
});
beforeEach(() => {
  mocks.authenticated = true;
  mocks.from.mockClear();
  mocks.update.mockClear();
  mocks.eq.mockClear();
  mocks.error = null;
  mocks.from.mockImplementation(() => {
    const query = { insert: async () => ({ error: null }), update: vi.fn((value) => { mocks.update(value); return query; }),
      eq: vi.fn((key, value) => { mocks.eq(key, value); return query; }),
      select: vi.fn(() => query), single: async () => ({ error: mocks.error, data: {
        id: 'settings-id',
        flat_delivery_fee: 25, free_delivery_enabled: false, free_delivery_threshold: 199,
        handling_fee: 5, estimated_delivery_minutes: 30,
      } }) };
    return query;
  });
});
describe('admin delivery estimate setting', () => {
  it('requires authentication before reading or updating settings', async () => {
    mocks.authenticated = false;
    expect((await GET()).status).toBe(401);
    expect((await PATCH(request(body))).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it.each([0, -1, 241, 1.5, '30', true, null, undefined])('rejects invalid minutes %s before updating any fees', async (value) => {
    expect((await PATCH(request({ ...body, estimatedDeliveryMinutes: value }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('saves and returns one shared estimate alongside the existing fees', async () => {
    const response = await PATCH(request(body));
    expect(response.status).toBe(200);
    expect((await response.json()).estimatedDeliveryMinutes).toBe(30);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ estimated_delivery_minutes: 30,
      flat_delivery_fee: 25, handling_fee: 5 }));
    expect(mocks.eq).toHaveBeenCalledWith('id', 'settings-id');
  });
  it('fails without updating when the singleton cannot be identified', async () => {
    mocks.error = { code: 'PGRST116', message: 'private database details' };
    const response = await PATCH(request(body));
    expect(response.status).toBe(500);
    expect(mocks.update).not.toHaveBeenCalled();
    expect(JSON.stringify(await response.json())).not.toContain('private database details');
  });
});

describe('admin extra store fee setting', () => {
  it.each([-1, '15', Number.NaN, null])('rejects an invalid extra store fee %s', async (value) => {
    expect((await PATCH(request({ ...body, extraStopFee: value }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('saves the extra store fee with the delivery fees, and leaves it unchanged when omitted', async () => {
    expect((await PATCH(request({ ...body, extraStopFee: 20 }))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ extra_stop_fee: 20, flat_delivery_fee: 25 }));
    mocks.update.mockClear();
    expect((await PATCH(request(body))).status).toBe(200);
    expect(mocks.update.mock.calls[0]![0]).not.toHaveProperty('extra_stop_fee');
  });
  it('accepts 0 to turn the surcharge off', async () => {
    expect((await PATCH(request({ ...body, extraStopFee: 0 }))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ extra_stop_fee: 0 }));
  });
});

describe('admin checkout fee display', () => {
  it('saves both handling prices and preserves the free-delivery price when omitted', async () => {
    expect((await PATCH(request({ ...body, handlingFee: 6.7, freeDeliveryHandlingFee: 9 }))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ handling_fee: 6.7, free_delivery_handling_fee: 9 }));
    mocks.update.mockClear();
    expect((await PATCH(request(body))).status).toBe(200);
    expect(mocks.update.mock.calls[0]![0]).not.toHaveProperty('free_delivery_handling_fee');
  });
  it.each([-1, '9', null, true, 1.999, 100000000])('rejects invalid free-delivery handling fee %s', async value => {
    expect((await PATCH(request({ ...body, freeDeliveryHandlingFee: value }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('saves paise comparison fees and zero-price labels independently of charges', async () => {
    expect((await PATCH(request({ ...body, originalDeliveryFee: 30, originalHandlingFee: 12.55, deliveryFeeShowFree: false, handlingFeeShowFree: true }))).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ original_delivery_fee: 30, original_handling_fee: 12.55, delivery_fee_show_free: false, handling_fee_show_free: true, handling_fee: 5 }));
  });
  it('clears comparisons explicitly but preserves omitted display settings', async () => {
    expect((await PATCH(request({ ...body, originalHandlingFee: null }))).status).toBe(200);
    expect(mocks.update.mock.calls[0]![0]).toMatchObject({ original_handling_fee: null });
    expect(mocks.update.mock.calls[0]![0]).not.toHaveProperty('original_delivery_fee');
  });
  it.each([-1, '12.55', 1.999, 100000000, true])('rejects malformed original fee %s before writing', async (value) => {
    expect((await PATCH(request({ ...body, originalHandlingFee: value }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it('rejects non-boolean FREE settings', async () => {
    expect((await PATCH(request({ ...body, handlingFeeShowFree: 'true' }))).status).toBe(400);
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

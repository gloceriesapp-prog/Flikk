import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ authenticated: true, rpc: vi.fn(), user: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => mocks.authenticated ? { actor: { email: 'admin@example.test' }, denied: null } : { actor: null, denied: new Response(null, { status: 401 }) } }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { rpc: mocks.rpc, from: mocks.from } }));
import { GET, PATCH, POST } from '../../../apps/admin/src/app/api/welcome-delivery/route';
import { DEFAULT_WELCOME_OFFER } from '../../../packages/welcome-delivery/config.cjs';

const request = (method: string, value: unknown) => new Request('http://localhost/api/welcome-delivery', { method, body: JSON.stringify(value) });
const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const reason = 'Customer called support';
beforeEach(() => {
  vi.clearAllMocks(); mocks.authenticated = true; vi.stubEnv('WELCOME_DELIVERY_ACTIVATION_READY', 'false');
  const query = { select: () => query, eq: () => query, in: () => query, limit: () => query, maybeSingle: mocks.user };
  mocks.from.mockReturnValue(query);
});
afterEach(() => vi.unstubAllEnvs());

it('requires an admin for every call', async () => {
  mocks.authenticated = false;
  for (const response of [await GET(), await PATCH(request('PATCH', {})), await POST(request('POST', {}))]) expect(response.status).toBe(401);
  expect(mocks.rpc).not.toHaveBeenCalled(); expect(mocks.from).not.toHaveBeenCalled();
});
it('saves through the audited, versioned database function only', async () => {
  mocks.rpc.mockResolvedValue({ data: { ...DEFAULT_WELCOME_OFFER, version: 2 }, error: null });
  expect((await PATCH(request('PATCH', { config: DEFAULT_WELCOME_OFFER, reason }))).status).toBe(200);
  expect(mocks.rpc).toHaveBeenCalledWith('save_welcome_ladder', { p_actor: 'admin@example.test', p_reason: reason, p_expected_version: 1, p_config: DEFAULT_WELCOME_OFFER });
});
it('refuses to turn the offer on until the rollout is confirmed', async () => {
  const body = { config: { ...DEFAULT_WELCOME_OFFER, enabled: true }, reason };
  expect((await PATCH(request('PATCH', body))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
  vi.stubEnv('WELCOME_DELIVERY_ACTIVATION_READY', 'true');
  mocks.rpc.mockResolvedValue({ data: body.config, error: null });
  expect((await PATCH(request('PATCH', body))).status).toBe(200);
});
it('rejects invalid settings and missing reasons', async () => {
  for (const body of [{ config: { ...DEFAULT_WELCOME_OFFER, slots: [] }, reason }, { config: DEFAULT_WELCOME_OFFER, reason: 'short' }, { config: DEFAULT_WELCOME_OFFER }]) expect((await PATCH(request('PATCH', body))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it('reports a conflict without leaking database details', async () => {
  mocks.rpc.mockResolvedValue({ error: { code: 'P0421', message: 'private details' } });
  const response = await PATCH(request('PATCH', { config: DEFAULT_WELCOME_OFFER, reason }));
  expect(response.status).toBe(409);
  expect(JSON.stringify(await response.json())).not.toContain('private details');
});
it('looks a customer up by phone and only ever returns the masked number', async () => {
  mocks.user.mockResolvedValue({ data: { id, name: 'Asha', phone: '+919876543210', created_at: 'x' }, error: null });
  mocks.rpc.mockResolvedValue({ data: { ladder: null, steps: [], devices: [], history: [] }, error: null });
  const response = await POST(request('POST', { action: 'lookup', phone: '98765 43210' }));
  const text = JSON.stringify(await response.json());
  expect(response.status).toBe(200);
  expect(text).toContain('98XXX XX210'); expect(text).not.toContain('9876543210');
  expect(mocks.rpc).toHaveBeenCalledWith('welcome_ladder_lookup', { p_customer: id });
  expect((await POST(request('POST', { action: 'lookup', phone: '123' }))).status).toBe(400);
});
it('audits support actions with a reason', async () => {
  mocks.rpc.mockResolvedValue({ error: null });
  for (const action of ['restore', 'allow_device']) {
    expect((await POST(request('POST', { action, id }))).status).toBe(400);
    expect((await POST(request('POST', { action, id: 'x', reason }))).status).toBe(400);
  }
  expect((await POST(request('POST', { action: 'delete', id, reason }))).status).toBe(400);
  expect(mocks.rpc).not.toHaveBeenCalled();
  await POST(request('POST', { action: 'restore', id, reason }));
  expect(mocks.rpc).toHaveBeenLastCalledWith('correct_welcome_delivery', { p_actor: 'admin@example.test', p_reason: reason, p_id: id });
  await POST(request('POST', { action: 'allow_device', id, reason }));
  expect(mocks.rpc).toHaveBeenLastCalledWith('allow_welcome_device', { p_actor: 'admin@example.test', p_reason: reason, p_customer: id });
});

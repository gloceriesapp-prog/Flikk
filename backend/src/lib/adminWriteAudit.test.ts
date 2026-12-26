// Every admin write leaves a row, and money settings keep the old value.
import { beforeEach, expect, it, vi } from 'vitest';

const ID = '00000000-0000-4000-8000-000000000001';
const fixture = vi.hoisted(() => ({ audit: [] as Record<string, unknown>[], auditFails: false, writes: 0, session: true }));
vi.mock('@/lib/adminSession', () => ({ ADMIN_SESSION_COOKIE: 'admin', isValidAdminSessionCookie: async () => fixture.session }));
vi.mock('@/lib/adminIdentity', () => ({ adminEmail: () => 'admin@example.com', adminUserId: () => 'admin' }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => ({ actor: { id: 'admin', email: 'admin@example.com' }, denied: null }) }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: (table: string) => {
  if (table === 'admin_audit_log') return { insert: async (row: Record<string, unknown>) => {
    if (fixture.auditFails) return { error: new Error('down') };
    fixture.audit.push(row); return { error: null };
  } };
  const row = { id: ID, commission_rate: 0.05, dispatch_step_seconds: 30 };
  const builder: Record<string, unknown> = new Proxy({}, { get: (_t, key) => {
    if (key === 'then') return (resolve: (v: unknown) => unknown) => Promise.resolve({ data: row, error: null }).then(resolve);
    return () => { if (['update', 'insert', 'upsert', 'delete'].includes(String(key))) fixture.writes++; return builder; };
  } });
  return builder;
} } }));

import { proxy } from '../../../apps/admin/src/proxy';
import { PATCH as platformSettings } from '../../../apps/admin/src/app/api/platform-settings/route';
import { PUT as storeCommission } from '../../../apps/admin/src/app/api/stores/[id]/commission/route';
import { DELETE as deletePromo } from '../../../apps/admin/src/app/api/promo-codes/[id]/route';

// What the proxy reads off a NextRequest.
const call = (method: string, path: string) => proxy({ method, url: `https://admin.test${path}`, nextUrl: new URL(`https://admin.test${path}`),
  headers: new Headers(), cookies: { get: () => ({ value: 'signed' }) } } as never);
const body = (value: unknown) => new Request('https://admin.test/x', { method: 'PATCH', body: JSON.stringify(value) });
const params = { params: Promise.resolve({ id: ID }) };

beforeEach(() => Object.assign(fixture, { audit: [], auditFails: false, writes: 0, session: true }));

it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('records an admin %s before the route runs', async (method) => {
  expect((await call(method, '/api/brands')).status).toBe(200);
  expect(fixture.audit).toEqual([{ actor: 'admin@example.com', action: 'write', target_type: 'api', target_id: '/api/brands', details: { method } }]);
});

it('records nothing for reads, sign-in, the image worker or a stranger', async () => {
  await call('GET', '/api/brands');
  await call('POST', '/api/auth/otp/send');
  await call('POST', '/api/product-images/worker/claim');
  fixture.session = false;
  expect((await call('POST', '/api/brands')).status).toBe(401);
  expect(fixture.audit).toEqual([]);
});

it('stops the write when it cannot be recorded', async () => {
  fixture.auditFails = true;
  expect((await call('POST', '/api/brands')).status).toBe(503);
});

it('keeps the old and new value of a money setting', async () => {
  await platformSettings(body({ commissionRate: 0.08 }));
  await storeCommission(body({ commissionRate: 0.1 }), params);
  await deletePromo(body({}), params);
  expect(fixture.audit.map((row) => [row.action, row.target_type])).toEqual([
    ['change', 'platform_settings'], ['change', 'store_commission'], ['delete', 'promo_code']]);
  expect(fixture.audit[0].details).toMatchObject({ from: { commission_rate: 0.05 }, to: { commission_rate: 0.08 } });
  expect(fixture.audit[1].details).toMatchObject({ from: { commission_rate: 0.05 }, to: { commission_rate: 0.1 } });
});

it('changes no money setting when the audit row cannot be written', async () => {
  fixture.auditFails = true;
  await platformSettings(body({ commissionRate: 0.08 }));
  await storeCommission(body({ commissionRate: 0.1 }), params);
  await deletePromo(body({}), params);
  expect(fixture.writes).toBe(0);
});

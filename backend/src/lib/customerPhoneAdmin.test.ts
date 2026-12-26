// Admin never receives a customer's full number except through the audited
// reveal, and every export is recorded before the file is handed out.
import { beforeEach, expect, it, vi } from 'vitest';

const PHONE = '+919876543210';
const MASKED = '98XXX XX210';
const ID = '00000000-0000-4000-8000-000000000001';
const fixture = vi.hoisted(() => ({ tables: {} as Record<string, unknown[]>, rpc: {} as Record<string, unknown>, audit: [] as Record<string, unknown>[], auditFails: false }));

vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => ({ actor: { id: 'admin', email: 'admin@example.com' }, denied: null }) }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: {
  from: (table: string) => {
    if (table === 'admin_audit_log') return { insert: async (row: Record<string, unknown>) => {
      if (fixture.auditFails) return { error: new Error('down') };
      fixture.audit.push(row); return { error: null };
    } };
    let single = false;
    const builder: Record<string, unknown> = new Proxy({}, { get: (_t, key) => {
      if (key === 'then') {
        const rows = fixture.tables[table] ?? [];
        return (resolve: (v: unknown) => unknown) => Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null, count: rows.length }).then(resolve);
      }
      return () => { if (key === 'maybeSingle' || key === 'single') single = true; return builder; };
    } });
    return builder;
  },
  rpc: async (name: string) => ({ data: fixture.rpc[name] ?? [], error: null }),
  auth: { admin: { getUserById: async () => ({ data: { user: null }, error: null }) } },
} }));

import { GET as customers } from '../../../apps/admin/src/app/api/customers/route';
import { GET as customer } from '../../../apps/admin/src/app/api/customers/[id]/route';
import { POST as reveal } from '../../../apps/admin/src/app/api/customers/[id]/reveal/route';
import { GET as search } from '../../../apps/admin/src/app/api/search/route';
import { GET as orders } from '../../../apps/admin/src/app/api/orders/route';
import { GET as referrals } from '../../../apps/admin/src/app/api/referrals/route';
import { GET as reviews } from '../../../apps/admin/src/app/api/reviews/route';
import { GET as pendingCarts } from '../../../apps/admin/src/app/api/pending-carts/route';
import { GET as deletions } from '../../../apps/admin/src/app/api/customer-deletions/route';
import { GET as pushMessages } from '../../../apps/admin/src/app/api/push-messages/route';
import { GET as pushOutbox } from '../../../apps/admin/src/app/api/push-outbox/route';
import { GET as storeExport } from '../../../apps/admin/src/app/api/store-payouts/export/route';

const params = { params: Promise.resolve({ id: ID }) };
const get = (path: string) => Object.assign(new Request(`https://admin.test${path}`), { nextUrl: new URL(`https://admin.test${path}`) }) as never;
const person = { id: ID, name: null, phone: PHONE };
const order = { id: ID, order_number: 'G-1', customer_id: ID, store_id: ID, total: 100, status: 'delivered', placed_at: '2026-12-26T00:00:00Z', commission_amount: 5, stores: { name: 'Shop', zones: null } };

beforeEach(() => {
  fixture.audit = []; fixture.auditFails = false;
  fixture.rpc = { admin_pending_carts: [{ customer_id: ID, customer_name: null, phone: PHONE, lines: 1, item_count: 1, estimated_paise: 100, updated_at: order.placed_at, items: [] }] };
  fixture.tables = {
    users: [person], orders: [order], stores: [], addresses: [], customer_blocks: [],
    referral_signups: [{ id: ID, created_at: order.placed_at, referred: person, referral_codes: { code: 'AB', referrer: person } }],
    reviews: [{ id: ID, rating: 5, store_id: ID, users: person, stores: { name: 'Shop' } }],
    customer_deletion_requests: [{ id: ID, customer_id: ID, status: 'pending', created_at: order.placed_at, users: { name: null, phone: PHONE } }],
    admin_push_messages: [{ id: ID, audience: 'customer', users: { name: null, phone: PHONE } }],
    customer_notifications: [{ id: ID, users: { name: null, phone: PHONE } }],
  };
});

it.each([
  ['customer list', () => customers(get('/api/customers'))],
  ['customer page', () => customer(get('/api/customers/1'), params)],
  ['top search', () => search(get('/api/search?q=98765'))],
  ['orders list', () => orders(get('/api/orders?paged=1'))],
  ['orders CSV', () => orders(get('/api/orders?format=csv'))],
  ['referrals', () => referrals()],
  ['reviews', () => reviews()],
  ['pending carts', () => pendingCarts()],
  ['deletion requests', () => deletions(get('/api/customer-deletions'))],
  ['sent messages', () => pushMessages()],
  ['push outbox', () => pushOutbox(get('/api/push-outbox'))],
] as [string, () => Promise<Response>][])('%s sends the masked number only', async (_name, call) => {
  const response = await call();
  const body = await response.text();
  expect(response.status).toBe(200);
  expect(body).not.toContain('9876543210');
  expect(body).toContain(MASKED);
});

const post = () => reveal(new Request('https://admin.test/reveal', { method: 'POST', body: '{}' }), params);

it('reveal returns the number and records who asked', async () => {
  const response = await post();
  expect(await response.json()).toEqual({ phone: PHONE });
  expect(fixture.audit).toEqual([{ actor: 'admin@example.com', action: 'reveal_phone', target_type: 'customer', target_id: ID, details: {} }]);
});

it('gives no number and no export when the audit row cannot be written', async () => {
  fixture.auditFails = true;
  const revealed = await post();
  expect(revealed.status).toBe(500);
  expect(await revealed.text()).not.toContain('9876543210');
  for (const response of [await orders(get('/api/orders?format=csv')), await storeExport(get('/api/store-payouts/export?from=2026-12-01&to=2026-12-02'))]) {
    expect(response.status).toBe(500);
    expect(response.headers.get('Content-Type')).not.toContain('text/csv');
  }
});

it('records each export', async () => {
  await orders(get('/api/orders?format=csv'));
  await storeExport(get('/api/store-payouts/export?from=2026-12-01&to=2026-12-02'));
  expect(fixture.audit.map((row) => [row.action, row.target_type])).toEqual([['export', 'orders'], ['export', 'store_money']]);
});

it('reveals the recipient number saved on that order', async () => {
  fixture.tables.orders = [{ address_id: ID, delivery_address_at_order: { recipient_phone: '+918888888888' } }];
  const response = await reveal(new Request('https://admin.test/reveal', { method: 'POST', body: JSON.stringify({ orderId: ID }) }), params);
  expect(await response.json()).toEqual({ phone: '+918888888888' });
  expect(fixture.audit[0]).toMatchObject({ target_type: 'order_recipient', target_id: ID });
});

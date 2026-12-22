import { beforeEach, expect, it, vi } from 'vitest';

// Admin adds a store manager by phone (apps/admin/src/app/api/stores/[id]/team).
const db = vi.hoisted(() => ({
  users: [] as { id: string; role: string; phone: string }[],
  upserts: [] as Record<string, unknown>[],
  createUser: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => ({ actor: { id: 'admin-1' }, denied: null }) }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: {
  auth: { admin: { createUser: db.createUser, listUsers: vi.fn(async () => ({ data: { users: [] }, error: null })) } },
  rpc: db.rpc,
  from: () => ({
    select: () => ({ in: (_col: string, phones: string[]) => ({ limit: async () => ({ data: db.users.filter(u => phones.includes(u.phone)), error: null }) }) }),
    upsert: async (row: Record<string, unknown>) => { db.upserts.push(row); return { error: null }; },
  }),
} }));

import { POST } from '../../../apps/admin/src/app/api/stores/[id]/team/route';

const STORE = '00000000-0000-4000-8000-000000000001';
const add = (phone: string) => POST(new Request('https://admin.test', { method: 'POST', body: JSON.stringify({ active: true, phone }) }),
  { params: Promise.resolve({ id: STORE }) } as never);

beforeEach(() => {
  db.users = []; db.upserts = []; vi.clearAllMocks();
  db.rpc.mockResolvedValue({ error: null });
  db.createUser.mockResolvedValue({ data: { user: { id: 'new-user' } }, error: null });
});

it('adds a manager who has never used Gloceries: creates their account first', async () => {
  const res = await add('98765 43210');
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true, created: true });
  expect(db.createUser).toHaveBeenCalledWith({ phone: '+919876543210', phone_confirm: true });
  expect(db.upserts).toEqual([{ id: 'new-user', phone: '+919876543210', role: 'customer' }]);
  expect(db.rpc).toHaveBeenCalledWith('manage_store_member', { p_store: STORE, p_user: 'new-user', p_admin: 'admin-1', p_active: true });
});

it('reuses an existing account, whatever format its phone was saved in', async () => {
  db.users = [{ id: 'existing', role: 'customer', phone: '919876543210' }];
  const res = await add('+91 98765 43210');
  expect(await res.json()).toEqual({ ok: true, created: false });
  expect(db.createUser).not.toHaveBeenCalled();
  expect(db.rpc).toHaveBeenCalledWith('manage_store_member', expect.objectContaining({ p_user: 'existing' }));
});

it('explains why a number cannot be added', async () => {
  db.users = [{ id: 'rider', role: 'rider', phone: '+919876543210' }];
  db.rpc.mockResolvedValue({ error: { message: 'MEMBER_HAS_ANOTHER_STORE' } });
  const res = await add('9876543210');
  expect(res.status).toBe(409);
  expect((await res.json()).error).toMatch(/manager at another store/);
});

it('rejects a number that is not 10 digits without touching accounts', async () => {
  const res = await add('12345');
  expect(res.status).toBe(400);
  expect(db.createUser).not.toHaveBeenCalled();
  expect(db.rpc).not.toHaveBeenCalled();
});

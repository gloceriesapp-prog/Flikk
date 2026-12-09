import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({ authorized: true, failed: false }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => fixture.authorized ? { denied: null } : { denied: new Response('{}', { status: 401 }) } }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { from: vi.fn(() => {
  const chain = { select: () => chain, order: () => chain, then: (resolve: (value: unknown) => unknown) => Promise.resolve({
    data: [{ id: 'sweets', name: 'Sweets', sort_order: 1, is_active: false, image_url: null }], error: fixture.failed ? { message: 'database detail' } : null,
  }).then(resolve) };
  return chain;
}) } }));
import { GET } from '../../../apps/admin/src/app/api/home-tabs/route';
import { supabaseAdmin } from '../../../apps/admin/src/lib/supabase/admin';
beforeEach(() => { fixture.authorized = true; fixture.failed = false; vi.clearAllMocks(); });
it('includes disabled shortcuts for Admin, preventing an unwanted duplicate setup entry', async () => {
  const response = await GET();
  expect(await response.json()).toEqual([expect.objectContaining({ id: 'sweets', name: 'Sweets', isActive: false })]);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
});
it('requires Admin before any list query', async () => {
  fixture.authorized = false;
  expect((await GET()).status).toBe(401);
  expect(supabaseAdmin.from).not.toHaveBeenCalled();
});
it('does not leak database error details', async () => {
  fixture.failed = true;
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: 'Could not load Quick categories.' });
});

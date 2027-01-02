import { beforeEach, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({
  signedIn: true,
  rpc: vi.fn(async (_name: string, args: { p_product: string }) => (
    args.p_product.endsWith('2') ? { data: 'A size is priced above its MRP.', error: null }
      : args.p_product.endsWith('3') ? { data: null, error: { code: 'XX000' } }
        : { data: null, error: null })),
}));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => fx.signedIn
  ? { actor: { id: 'admin', email: 'admin@example.test' }, denied: null }
  : { actor: null, denied: Response.json({ error: 'Sign in to continue.' }, { status: 401 }) } }));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { rpc: fx.rpc, from: () => { throw new Error('not used'); } } }));
import { GET, POST } from '../../../apps/admin/src/app/api/approvals/products/bulk/route';

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const post = (body: unknown) => POST(new Request('https://admin.test/api/approvals/products/bulk', { method: 'POST', body: JSON.stringify(body) }));

beforeEach(() => { fx.signedIn = true; fx.rpc.mockClear(); });

it('needs an admin session', async () => {
  fx.signedIn = false;
  expect((await post({ ids: [id(1)], decision: 'approve' })).status).toBe(401);
  expect((await GET(new Request('https://admin.test/api/approvals/products/bulk'))).status).toBe(401);
  expect(fx.rpc).not.toHaveBeenCalled();
});

it('approves each product and reports the ones that could not be', async () => {
  const res = await post({ ids: [id(1), id(2), id(3), id(1)], decision: 'approve' });
  expect((await res.json()).results).toEqual([
    { id: id(1), problem: null },
    { id: id(2), problem: 'A size is priced above its MRP.' },
    { id: id(3), problem: 'Could not update this product. Please retry.' },
  ]);
  expect(fx.rpc).toHaveBeenCalledWith('review_product', { p_product: id(1), p_approve: true, p_reason: null, p_actor: 'admin@example.test' });
});

it('rejects only with a reason, and refuses bad or too many ids', async () => {
  expect((await post({ ids: [id(1)], decision: 'reject', reason: '  ' })).status).toBe(400);
  expect((await post({ ids: ['x'], decision: 'approve' })).status).toBe(400);
  expect((await post({ ids: Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`), decision: 'approve' })).status).toBe(400);
  expect(fx.rpc).not.toHaveBeenCalled();
  expect((await post({ ids: [id(1)], decision: 'reject', reason: 'Blurry photo' })).status).toBe(200);
  expect(fx.rpc).toHaveBeenCalledWith('review_product', expect.objectContaining({ p_approve: false, p_reason: 'Blurry photo' }));
});

import { beforeEach, expect, it, vi } from 'vitest';

// Admin product saves and approvals require a sub-category (migration
// 20261104140000): the product's category is its sub-category's parent.
// They also need a photo: products without one are never shown in the apps.
const db = vi.hoisted(() => ({
  parent: 'Chicken' as string | null,
  product: { sub_category_id: null, image_url: 'https://cdn.test/p.webp' } as Record<string, unknown>,
  rpc: vi.fn(async (_name: string, _args?: unknown): Promise<{ data: unknown; error: null }> => ({ data: null, error: null })),
}));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => ({ actor: { id: 'admin', email: 'admin@example.test' }, denied: null }) }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { rpc: db.rpc, from: (table: string) => {
  const chain: Record<string, unknown> = {};
  Object.assign(chain, {
    select: () => chain, eq: () => chain,
    update: () => chain,
    maybeSingle: async () => table === 'sub_categories'
      ? { data: db.parent ? { categories: { name: db.parent } } : null, error: null }
      : { data: db.product, error: null },
    single: async () => ({ data: { id: 'p1' }, error: null }),
  });
  return chain;
} } }));
import { POST } from '../../../apps/admin/src/app/api/products/route';
import { PATCH as approve } from '../../../apps/admin/src/app/api/products/[id]/approval/route';

const body = { storeId: 's1', name: 'Chicken curry cut', category: 'Anything', stockStatus: 'in_stock', imageUrl: 'https://cdn.test/p.webp',
  variants: [{ unitType: 'kg', quantity: 1, price: 240, stockQuantity: 5 }] };
const post = (input: unknown) => POST(new Request('https://admin.test/api/products', { method: 'POST', body: JSON.stringify(input) }));
const ctx = { params: Promise.resolve({ id: 'p1' }) } as never;
const approval = (value: boolean) => approve(new Request('https://admin.test/api/products/p1/approval', { method: 'PATCH', body: JSON.stringify({ approve: value }) }), ctx);

beforeEach(() => { db.parent = 'Chicken'; db.product = { sub_category_id: null, image_url: 'https://cdn.test/p.webp' }; db.rpc.mockReset(); db.rpc.mockResolvedValue({ data: null, error: null }); });

it('refuses a product with no sub-category, or one that no longer exists', async () => {
  expect((await post(body)).status).toBe(400);
  db.parent = null;
  expect((await post({ ...body, subCategoryId: 'sub-gone' })).status).toBe(400);
  expect(db.rpc).not.toHaveBeenCalled();
});

it('takes the category from the sub-category, so chicken options follow it', async () => {
  await post({ ...body, subCategoryId: 'sub-curry', cutOptionsEnabled: true, bulkMinKg: 5 });
  expect(db.rpc).toHaveBeenCalledWith('save_catalogue_product', expect.objectContaining({
    p_fields: expect.objectContaining({ category: 'Chicken', sub_category_id: 'sub-curry' }) }));
});

// The checks themselves are in the database: backend/tests/sql/bulk-products.sql.
it('approves through the database check and passes its refusal on', async () => {
  expect((await approval(true)).status).toBe(200);
  expect(db.rpc).toHaveBeenCalledWith('review_product', expect.objectContaining({ p_product: 'p1', p_approve: true }));
  db.rpc.mockResolvedValueOnce({ data: 'Add a photo to this product before approving it.', error: null });
  const refused = await approval(true);
  expect(refused.status).toBe(409);
  expect(await refused.json()).toEqual({ error: 'Add a photo to this product before approving it.' });
});

it('adding a product needs a photo', async () => {
  expect((await post({ ...body, imageUrl: '', subCategoryId: 'sub-curry' })).status).toBe(400);
  expect(db.rpc).not.toHaveBeenCalled();
});

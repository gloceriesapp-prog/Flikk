import { beforeEach, expect, it, vi } from 'vitest';
import { pasteProduct } from '../../../packages/product-form/src/lib/productJson';
import { appendProductPhotos } from '../../../packages/product-form/src/lib/productPhotoUpload';
import { orderByName } from '../../../packages/product-form/src/lib/photoOrder';
import { checkPhotoCount, toVariantPayload, validateProductInput } from '../../../packages/product-form/src/lib/productValidation';

const db = vi.hoisted(() => ({
  rpc: vi.fn(async (_name: string, _args?: unknown): Promise<{ data: unknown; error: null }> => ({ data: 'p1', error: null })),
  written: [] as { table: string; op: string; row: unknown }[],
}));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => ({ actor: { id: 'admin', email: 'admin@example.test' }, denied: null }) }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: { rpc: db.rpc, from: (table: string) => {
  const chain: Record<string, unknown> = {};
  const answer = () => ({ error: null, data: table === 'product_variants' ? [{ id: 'v1', unit_type: 'kg', quantity: 1, stock_quantity: 7 }] : [] });
  Object.assign(chain, {
    select: () => chain, eq: () => chain,
    update: (row: unknown) => { db.written.push({ table, op: 'update', row }); return chain; },
    upsert: (row: unknown) => { db.written.push({ table, op: 'upsert', row }); return chain; },
    then: (done: (value: unknown) => unknown) => done(answer()),
    maybeSingle: async () => ({ data: table === 'sub_categories' ? { categories: { name: 'Bakery' } } : {}, error: null }),
    single: async () => ({ data: { id: 'p1' }, error: null }),
  });
  return chain;
} } }));
import { POST } from '../../../apps/admin/src/app/api/products/route';

const json = JSON.stringify({ store: 'Other Shop', name: 'Test Bread', name_kn: 'ಬ್ರೆಡ್', sub_category: 'Bread', photos: ['a.jpg'],
  sizes: [{ unit: 'kg', quantity: 1, mrp: 80 }, { unit: 'g', quantity: 500, mrp: '', stock: 0 }] });
const variant = { unitType: 'kg', quantity: 1, price: 0, originalPrice: 80, stockQuantity: 7, stockDefaulted: true };
const body = { storeId: 's1', name: 'Test Bread', category: 'Bakery', subCategoryId: 'sub-1', stockStatus: 'in_stock',
  imageUrl: 'https://cdn.test/p.webp', variants: [variant] };
const post = (input: unknown) => POST(new Request('https://admin.test/api/products', { method: 'POST', body: JSON.stringify(input) }));
const saved = () => db.rpc.mock.calls.find((call) => call[0] === 'save_catalogue_product')?.[1] as { p_fields: Record<string, unknown>; p_variants: Record<string, unknown>[] };

beforeEach(() => { db.rpc.mockClear(); db.written.length = 0; });

it('fills the form from JSON without inventing an MRP, price or photo', () => {
  const product = pasteProduct(json);
  expect(product.variants).toEqual([
    { unitType: 'kg', quantity: 1, price: 0, originalPrice: 80, stockQuantity: 7, stockDefaulted: true },
    { unitType: 'g', quantity: 500, price: 0, stockQuantity: 0 },
  ]);
  expect(product.notes.join(' ')).toMatch(/Size 2: enter the MRP.*Stock was missing: 7.*Now add the photos/);
  expect(product.photos).toEqual(['a.jpg']);
  expect(pasteProduct('{"name":"a","category":"Bakery","sizes":[{"unit":"kg","quantity":1,"mrp":5}]}')).toMatchObject({ category: 'Bakery', notes: ['Stock was missing: 7 is filled in. Check it.'] });
  expect(() => pasteProduct('[{"name":"a"},{"name":"b"}]')).toThrow(/one product/);
  expect(() => pasteProduct('{"name":"a","sizes":[{"unit":"kg","quantity":1,"price":9}]}')).toThrow(/MRP is the selling price/);
  expect(() => pasteProduct('{"name":"a","sizes":[{"unit":"box","quantity":1}]}')).toThrow(/unit must be/);
});

it('accepts MRP only, and refuses a size with no MRP', () => {
  const [full, blank] = pasteProduct(json).variants;
  const input = { storeId: 's1', name: 'x', category: 'Bakery', stockStatus: 'in_stock' as const };
  expect(() => validateProductInput({ ...input, variants: [blank] })).toThrow(/MRP/);
  expect(() => validateProductInput({ ...input, variants: [full] })).not.toThrow();
  expect(toVariantPayload([full])[0]).toMatchObject({ price: 80, original_price: 80, stock_quantity: 7 });
});

it('saves a pasted product as pending, at MRP, and records the default stock', async () => {
  await post({ ...body, fromPaste: true });
  expect(saved().p_fields).toMatchObject({ approval_status: 'pending', price: 80, original_price: 80 });
  expect(db.written).toContainEqual({ table: 'products', op: 'update', row: { submitted_by: 'admin@example.test' } });
  expect(db.written).toContainEqual({ table: 'product_stock_defaults', op: 'upsert', row: [{ variant_id: 'v1', stock: 7 }] });
});

it('a normal Add still goes live and marks nothing', async () => {
  await post({ ...body, variants: [{ ...variant, stockDefaulted: undefined }] });
  expect(saved().p_fields.approval_status).toBe('approved');
  expect(db.written.filter((w) => w.table === 'product_stock_defaults')).toEqual([]);
});

it('puts selected files in the order the JSON names them, others after', () => {
  const files = ['x.jpg', 'B.JPG', 'y.jpg', 'a.jpg'].map((name) => ({ name }));
  expect(orderByName(files, ['a.jpg', 'photos/b.jpg', 'missing.jpg']).map((f) => f.name)).toEqual(['a.jpg', 'B.JPG', 'x.jpg', 'y.jpg']);
});

it('allows 5 photos with the cover, and never drops the ones a product already has', async () => {
  const urls = (n: number) => Array.from({ length: n }, (_, i) => `https://cdn.test/${i}.webp`);
  expect(() => checkPhotoCount('https://cdn.test/c.webp', urls(4))).not.toThrow();
  expect(() => checkPhotoCount('https://cdn.test/c.webp', urls(5))).toThrow(/at most 5/);
  expect(() => checkPhotoCount('https://cdn.test/c.webp', urls(7), 8)).not.toThrow();
  expect(() => checkPhotoCount('https://cdn.test/c.webp', urls(7), 7)).toThrow(/at most 5/);
  expect(appendProductPhotos({ imageUrl: 'https://cdn.test/c.webp', extraImageUrls: urls(7) }, []).extraImageUrls).toHaveLength(7);
  expect(appendProductPhotos({}, urls(8).map((url) => ({ url, bgColor: null }))).extraImageUrls).toHaveLength(4);
  const answer = await post({ ...body, extraImageUrls: urls(5) });
  expect(answer.status).toBe(400);
  expect(db.rpc).not.toHaveBeenCalledWith('save_catalogue_product', expect.anything());
});

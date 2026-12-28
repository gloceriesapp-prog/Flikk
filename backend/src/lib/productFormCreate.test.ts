import { describe, expect, it } from 'vitest';
import { createProductRecord, editorPolicy, type CreatePolicy } from '../../../packages/product-form/src/server/createProduct';

const OWN = 'https://images.test/products/a.webp';
const STORE = '11111111-1111-4111-8111-111111111111';

// Records what would be written. No product exists with the same name.
function fakeDb(duplicate = false) {
  const writes: { kind: string; table: string; value: Record<string, unknown> }[] = [];
  const db = {
    rpc: async (name: string, args: Record<string, unknown>) => {
      writes.push({ kind: 'rpc', table: name, value: args });
      return { data: 'new-id', error: null };
    },
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        in: () => query,
        ilike: () => query,
        update: (value: Record<string, unknown>) => { writes.push({ kind: 'update', table, value }); return query; },
        maybeSingle: async () => ({ data: table === 'sub_categories' ? { categories: { name: 'Dairy' } } : null, error: null }),
        limit: async () => ({ data: duplicate ? [{ id: 'other' }] : [], error: null }),
        then: (resolve: (value: unknown) => void) => resolve({ data: [], error: null }),
      };
      return query;
    },
  };
  return { db: db as unknown as Parameters<typeof createProductRecord>[0], writes };
}

const body = (extra: Record<string, unknown> = {}) => ({
  storeId: STORE, name: 'Curd', subCategoryId: STORE, stockStatus: 'in_stock', imageUrl: OWN,
  variants: [{ id: 'someone-elses-pack', unitType: 'g', quantity: 500, price: 40, originalPrice: 45 }],
  ...extra,
});

const admin: CreatePolicy = { approvalStatus: 'approved' };
const editor = editorPolicy('editor@example.com', (url) => url.startsWith('https://images.test/'));
type SaveArgs = { p_fields: Record<string, unknown>; p_variants: Record<string, unknown>[] };
const saved = (writes: ReturnType<typeof fakeDb>['writes']) => writes.find((w) => w.table === 'save_catalogue_product')!.value as SaveArgs;

describe('product form save', () => {
  it('always holds an editor product for approval, whatever the body says', async () => {
    const { db, writes } = fakeDb();
    await createProductRecord(db, body({ approval_status: 'approved', approvalStatus: 'approved', quickTabKey: 'fresh', homeKeys: ['bestsellers'], premiumImageUrl: OWN }), editor);
    const args = saved(writes);
    expect(args.p_fields.approval_status).toBe('pending');
    expect(args.p_variants[0]).not.toHaveProperty('id');
    expect(writes.map((w) => w.table)).not.toContain('create_quick_tab_product');
    expect(JSON.stringify(writes)).not.toMatch(/home|premium/i);
    expect(writes).toContainEqual({ kind: 'update', table: 'products', value: { submitted_by: 'editor@example.com' } });
  });

  it('keeps admin saves approved and unsigned', async () => {
    const { db, writes } = fakeDb();
    await createProductRecord(db, body(), admin);
    expect(saved(writes).p_fields.approval_status).toBe('approved');
    expect(saved(writes).p_variants[0]).toHaveProperty('id', 'someone-elses-pack');
    expect(JSON.stringify(writes)).not.toContain('submitted_by');
  });

  it('computes the same prices for both', async () => {
    const a = fakeDb();
    const e = fakeDb();
    await createProductRecord(a.db, body(), admin);
    await createProductRecord(e.db, body(), editor);
    const price = ({ p_fields }: SaveArgs) => [p_fields.price, p_fields.original_price];
    expect(price(saved(e.writes))).toEqual(price(saved(a.writes)));
    expect(price(saved(e.writes))).toEqual([40, 45]);
  });

  it.each([['admin', admin], ['editor', editor]])('refuses a bad %s price or extra before writing', async (_, policy) => {
    for (const variant of [{ unitType: 'g', quantity: 500, price: 0 }, { unitType: 'g', quantity: 500, price: 40, platformMarkup: -1 }]) {
      const { db, writes } = fakeDb();
      await expect(createProductRecord(db, body({ variants: [variant] }), policy)).rejects.toThrow();
      expect(writes).toEqual([]);
    }
  });

  it('refuses an editor photo from elsewhere, in the gallery or a flavour too', async () => {
    const outside = 'https://elsewhere.test/x.webp';
    for (const extra of [{ imageUrl: outside }, { extraImageUrls: [outside] }, { options: [{ name: 'Mango', imageUrl: outside }] }]) {
      const { db, writes } = fakeDb();
      await expect(createProductRecord(db, body(extra), editor)).rejects.toThrow('Upload photos from this site only.');
      expect(writes).toEqual([]);
    }
  });

  it('refuses a second product with the same name at a store', async () => {
    const { db, writes } = fakeDb(true);
    await expect(createProductRecord(db, body(), editor)).rejects.toThrow(/already has a product/);
    expect(writes).toEqual([]);
  });
});

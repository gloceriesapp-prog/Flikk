import { beforeEach, expect, it, vi } from 'vitest';

// Admin → Home Sections picks (app/api/home-sections/*) and Inventory "Show on home".
const db = vi.hoisted(() => ({
  authorized: true,
  rpc: null as null | { name: string; args: unknown },
  rpcResult: { data: null as unknown, error: null as unknown },
  upserted: null as unknown,
  inserted: null as unknown,
  deleted: null as unknown,
  updated: null as unknown,
  updateMatches: [] as { key: string }[],
  content: null as null | { copy: Record<string, string>; updated_at: string },
  sections: [{ key: 'trending', title: null, enabled: true, sort_index: 0, is_custom: false, display_layout: 'horizontal' }] as Record<string, unknown>[],
  categories: [] as { id: string }[],
  pins: [{ section_key: 'trending', product_id: 'b0000000-0000-4000-8000-000000000002', position: 0 }] as Record<string, unknown>[],
}));
vi.mock('@/lib/supabase/client', () => ({ supabase: {} }));
vi.mock('@/lib/auth/requireAdmin', () => ({ requireAdmin: async () => db.authorized
  ? { actor: { id: 'admin', email: 'ops@example.com' }, denied: null }
  : { actor: null, denied: new Response(JSON.stringify({ error: 'Sign in to continue.' }), { status: 401 }) } }));
vi.mock('@/lib/supabase/admin', () => ({ supabaseAdmin: {
  rpc: async (name: string, args: unknown) => { db.rpc = { name, args }; return db.rpcResult; },
  from: (table: string) => {
    if (table === 'app_content') {
      const read = { eq: () => read, maybeSingle: async () => ({ data: db.content, error: null }) };
      const write = { eq: () => write, select: () => ({ maybeSingle: async () => ({ data: { updated_at: 't2' }, error: null }) }) };
      return { select: () => read, update: (value: unknown) => { db.updated = value; return write; } };
    }
    const rows = table === 'home_sections' ? db.sections : table === 'categories' ? db.categories : db.pins;
    const chain: Record<string, unknown> = {
      select: () => chain, order: () => chain, limit: () => chain, eq: () => chain, in: () => chain,
      maybeSingle: async () => ({ data: { sort_index: 120 }, error: null }),
      upsert: async (value: unknown) => { db.upserted = value; return { error: null }; },
      update: (value: unknown) => { db.updated = value; return { eq: () => ({ select: async () => ({ data: db.updateMatches, error: null }) }) }; },
      insert: async (value: unknown) => { db.inserted = value; return { error: null }; },
      delete: () => { db.deleted = table; return chain; },
      then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve),
    };
    return chain;
  },
} }));
import * as sections from '../../../apps/admin/src/app/api/home-sections/route';
import * as picks from '../../../apps/admin/src/app/api/home-sections/products/route';
import * as byProduct from '../../../apps/admin/src/app/api/home-sections/by-product/route';
import * as pageLayout from '../../../apps/admin/src/app/api/page-layout/route';
import { acceptsPins, isoToScheduleInput, newCustomSectionKey, parseProductIds, pinCapacity, scheduleToIso } from '../../../apps/admin/src/lib/homeSectionPins';
import { RECOMMENDED_SECTION_KEY } from '../../../packages/home-content/recommendedSection.js';

const A = 'a0000000-0000-4000-8000-000000000001';
const B = 'b0000000-0000-4000-8000-000000000002';
const json = (body: unknown, method = 'PUT') => new Request('http://admin/api', { method, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } });

beforeEach(() => { db.authorized = true; db.rpc = null; db.rpcResult = { data: null, error: null }; db.upserted = null; db.inserted = null; db.deleted = null; db.updated = null; db.updateMatches = []; db.content = null; });

it('helpers: only product rails and custom sections take picks; ids and schedules are validated', () => {
  expect(acceptsPins('trending')).toBe(true);
  expect(acceptsPins('everyday-dairy')).toBe(true);
  expect(acceptsPins('nearby-stores')).toBe(false);
  expect(acceptsPins(newCustomSectionKey(() => 0.5))).toBe(true);
  expect(() => parseProductIds([A, A])).toThrow(/only once/);
  expect(() => parseProductIds(['nope'])).toThrow();
  expect(() => parseProductIds(Array.from({ length: 31 }, (_, i) => `a0000000-0000-4000-8000-${String(i).padStart(12, '0')}`))).toThrow(/30/);
  expect(scheduleToIso('2026-11-01T09:30')).toBe('2026-11-01T04:00:00.000Z');
  expect(isoToScheduleInput('2026-11-01T04:00:00.000Z')).toBe('2026-11-01T09:30');
  expect(scheduleToIso('')).toBeNull();
});

it('GET lists sections with their picked product ids in order', async () => {
  const body = await (await sections.GET()).json();
  expect(body.find((row: { key: string }) => row.key === 'trending')).toMatchObject({ key: 'trending', display_layout: 'horizontal', product_ids: [B] });
});

it('offers recommendations without a migration and saves only manually selected products', async () => {
  const body = await (await sections.GET()).json();
  expect(body[0]).toMatchObject({ key: RECOMMENDED_SECTION_KEY, title: 'Recommended for you', enabled: true,
    is_custom: true, pinned_only: true, source_category_id: null, product_ids: [], display_layout: 'horizontal' });
  expect(acceptsPins(RECOMMENDED_SECTION_KEY)).toBe(true);
  const save = await sections.PUT(json({ sections: [{ key: RECOMMENDED_SECTION_KEY, title: 'Recommended for you',
    enabled: true, pinned_only: false, source_category_id: A, display_layout: 'horizontal' }] }));
  expect(save.status).toBe(200);
  expect(db.upserted).toEqual([expect.objectContaining({ key: RECOMMENDED_SECTION_KEY, is_custom: true,
    pinned_only: true, source_category_id: null })]);
  const selected = await picks.PUT(json({ key: RECOMMENDED_SECTION_KEY, productIds: [B, A] }));
  expect(selected.status).toBe(200);
  expect(db.rpc).toEqual({ name: 'admin_set_home_section_products', args: { p_key: RECOMMENDED_SECTION_KEY, p_product_ids: [B, A] } });
  expect((await sections.DELETE(new Request(`http://admin/api?key=${RECOMMENDED_SECTION_KEY}`))).status).toBe(400);
  expect(db.deleted).toBeNull();
});

it('PUT saves layout, schedule and the custom flag; a custom section needs a title', async () => {
  const res = await sections.PUT(json({ sections: [
    { key: 'trending', enabled: true, pinned_only: true, starts_at: '2026-11-01T09:30', ends_at: '' },
    { key: 'custom-abc12345', title: 'Diwali', enabled: false },
  ] }));
  expect(res.status).toBe(200);
  expect(db.upserted).toEqual([
    expect.objectContaining({ key: 'trending', sort_index: 0, is_custom: false, pinned_only: true, starts_at: '2026-11-01T04:00:00.000Z', ends_at: null }),
    expect.objectContaining({ key: 'custom-abc12345', sort_index: 10, is_custom: true, title: 'Diwali' }),
  ]);
  const bad = await sections.PUT(json({ sections: [{ key: 'custom-abc12345', title: ' ', enabled: true }] }));
  expect(bad.status).toBe(400);
  const backwards = await sections.PUT(json({ sections: [{ key: 'trending', enabled: true, starts_at: '2026-11-02T09:00', ends_at: '2026-11-01T09:00' }] }));
  expect(backwards.status).toBe(400);
});

it('POST enables a new custom section at the end; DELETE only removes custom ones', async () => {
  expect((await sections.POST(json({ title: 'Monsoon must-haves' }, 'POST'))).status).toBe(201);
  expect(db.inserted).toMatchObject({ title: 'Monsoon must-haves', enabled: true, is_custom: true, sort_index: 130 });
  expect((db.inserted as { key: string }).key).toMatch(/^custom-[a-z0-9]{8}$/);
  expect((await sections.POST(json({ title: '' }, 'POST'))).status).toBe(400);
  expect((await sections.DELETE(new Request('http://admin/api?key=trending', { method: 'DELETE' }))).status).toBe(400);
  expect(db.deleted).toBeNull();
  expect((await sections.DELETE(new Request('http://admin/api?key=custom-abc12345', { method: 'DELETE' }))).status).toBe(200);
});

it('keeps layout limits aligned with Home, and preserves omitted layouts during edits', async () => {
  const saved = await sections.PUT(json({ sections: [
    { key: 'trending', enabled: true },
    { key: 'deals-for-you', enabled: true, display_layout: 'grid' },
  ] }));
  expect(saved.status).toBe(200);
  expect(db.upserted).toEqual([
    expect.objectContaining({ key: 'trending', display_layout: 'horizontal' }),
    expect.objectContaining({ key: 'deals-for-you', display_layout: 'grid' }),
  ]);
  expect(pinCapacity('everyday-dairy')).toBe(7);
  expect(pinCapacity('deals-for-you')).toBe(6);
  expect(pinCapacity('custom-tasteofudupi', 'grid')).toBe(6);

  db.upserted = null;
  for (const [key, display_layout] of [['preorders', 'grid'], ['deals-for-you', 'carousel']]) {
    expect((await sections.PUT(json({ sections: [{ key, display_layout }] }))).status).toBe(400);
  }
  expect(db.upserted).toBeNull();
  expect((await sections.POST(json({ title: 'New local picks', display_layout: 'horizontal' }, 'POST'))).status).toBe(201);
  expect(db.inserted).toMatchObject({ display_layout: 'horizontal' });
});

it('section picks save through one RPC in the given order', async () => {
  expect((await picks.PUT(json({ key: 'trending', productIds: [B, A] }))).status).toBe(200);
  expect(db.rpc).toEqual({ name: 'admin_set_home_section_products', args: { p_key: 'trending', p_product_ids: [B, A] } });
  db.rpc = null;
  expect((await picks.PUT(json({ key: 'nearby-stores', productIds: [A] }))).status).toBe(400);
  expect(db.rpc).toBeNull();
  db.rpcResult = { data: null, error: { code: 'P0404', message: 'A pinned product no longer exists.' } };
  const gone = await picks.PUT(json({ key: 'trending', productIds: [A] }));
  expect(gone.status).toBe(404);
  expect((await gone.json()).error).toBe('A pinned product no longer exists.');
});

it('Inventory "Show on home" ticks sections for one product', async () => {
  db.rpcResult = { data: ['custom-abc12345', 'trending'], error: null };
  const res = await byProduct.PUT(json({ productId: A, keys: ['trending', 'custom-abc12345'] }));
  expect(await res.json()).toEqual({ keys: ['custom-abc12345', 'trending'] });
  expect(db.rpc).toEqual({ name: 'admin_set_product_home_sections', args: { p_product: A, p_keys: ['trending', 'custom-abc12345'] } });
  expect((await byProduct.PUT(json({ productId: A, keys: ['top-rated-stores'] }))).status).toBe(400);
  expect((await byProduct.GET(new Request('http://admin/api?productId=bad'))).status).toBe(400);
  db.authorized = false;
  expect((await byProduct.GET(new Request(`http://admin/api?productId=${A}`))).status).toBe(401);
});

it('saves a valid pre-order banner URL and rejects unsafe URLs', async () => {
  const banner = 'https://images.gloceries.com/appsui/pre-ordr-now.png';
  const save = (banner_image_url: string | null) => sections.PUT(json({ sections: [
    { key: 'preorders', enabled: true, banner_image_url },
    { key: 'trending', enabled: true },
  ] }));
  expect((await save(banner)).status).toBe(200);
  expect(db.upserted).toEqual([
    expect.objectContaining({ key: 'preorders', banner_image_url: banner }),
    expect.objectContaining({ key: 'trending', banner_image_url: null }),
  ]);
  expect((await save(null)).status).toBe(200);
  db.upserted = null;
  expect((await save('http://example.com/banner.png')).status).toBe(400);
  expect(db.upserted).toBeNull();
});


it('saves HTTPS product-shelf banners and preserves artwork omitted by older editors', async () => {
  db.sections = [{ key: 'trending', banner_image_url: 'https://images.gloceries.com/old.png' }];
  const result = await sections.PUT(json({ sections: [
    { key: 'deals-for-you', enabled: true, banner_image_url: 'https://images.gloceries.com/new.png' },
    { key: 'trending', enabled: true },
  ] }));
  expect(result.status).toBe(200);
  expect(db.upserted).toEqual([
    expect.objectContaining({ key: 'deals-for-you', banner_image_url: 'https://images.gloceries.com/new.png' }),
    expect.objectContaining({ key: 'trending', banner_image_url: 'https://images.gloceries.com/old.png' }),
  ]);
  for (const banner_image_url of ['http://unsafe.test/image.png', 'https://user:password@example.com/img', 42]) {
    expect((await sections.PUT(json({ sections: [{ key: 'trending', banner_image_url }] }))).status).toBe(400);
  }
});

it('saves an existing category as a product source, preserves omitted sources and supports switching back', async () => {
  db.categories = [{ id: A }];
  db.sections = [{ key: 'custom-abc12345', source_category_id: A }];
  const saved = await sections.PUT(json({ sections: [
    { key: 'trending', source_category_id: A },
    { key: 'custom-abc12345', title: 'Example' },
  ] }));
  expect(saved.status).toBe(200);
  expect(db.upserted).toEqual([
    expect.objectContaining({ key: 'trending', source_category_id: A }),
    expect.objectContaining({ key: 'custom-abc12345', source_category_id: A }),
  ]);
  expect((await sections.PUT(json({ sections: [{ key: 'trending', source_category_id: null }] }))).status).toBe(200);
  expect(db.upserted).toEqual([expect.objectContaining({ source_category_id: null })]);

  db.upserted = null;
  expect((await sections.PUT(json({ sections: [{ key: 'nearby-stores', source_category_id: A }] }))).status).toBe(400);
  expect((await sections.PUT(json({ sections: [{ key: 'trending', source_category_id: 'invalid' }] }))).status).toBe(400);
  db.categories = [];
  expect((await sections.PUT(json({ sections: [{ key: 'trending', source_category_id: B }] }))).status).toBe(400);
  expect(db.upserted).toBeNull();
});


it('offers the automatic newest-products section and saves its layout without a migration', async () => {
  const body = await (await sections.GET()).json();
  expect(body.filter((row: { key: string }) => row.key === 'new-for-you')).toHaveLength(1);
  expect(body.find((row: { key: string }) => row.key === 'new-for-you')).toMatchObject({
    enabled: true, is_custom: false, product_ids: [], display_layout: 'horizontal',
  });
  expect((await sections.PUT(json({ sections: [{
    key: 'new-for-you', title: 'Just arrived', subtitle: 'Fresh finds', enabled: false,
    display_layout: 'grid', bg_color: '#EDF4FF',
  }] }))).status).toBe(200);
  expect(db.upserted).toEqual([expect.objectContaining({
    key: 'new-for-you', title: 'Just arrived', enabled: false, is_custom: false, bg_color: '#EDF4FF', display_layout: 'grid',
  })]);
  expect(acceptsPins('new-for-you')).toBe(false);
});

it('PATCH changes only the Live switch, adds a row for a fixed block, and refuses anything else', async () => {
  db.updateMatches = [{ key: 'trending' }];
  expect((await sections.PATCH(json({ key: 'trending', enabled: false }, 'PATCH'))).status).toBe(200);
  expect(db.updated).toEqual({ enabled: false });
  expect(db.inserted).toBeNull();

  db.updateMatches = [];
  expect((await sections.PATCH(json({ key: 'buy-again', enabled: false }, 'PATCH'))).status).toBe(200);
  expect(db.inserted).toEqual({ key: 'buy-again', enabled: false, sort_index: 0, is_custom: false, pinned_only: false });

  db.inserted = null;
  expect((await sections.PATCH(json({ key: 'made-up', enabled: true }, 'PATCH'))).status).toBe(404);
  expect((await sections.PATCH(json({ key: 'trending', enabled: 'yes' }, 'PATCH'))).status).toBe(400);
  db.authorized = false;
  expect((await sections.PATCH(json({ key: 'trending', enabled: true }, 'PATCH'))).status).toBe(401);
  expect(db.inserted).toBeNull();
});

it("saving the All tab order writes only the order, never the card rows, and needs sign-in", async () => {
  const row = JSON.stringify({ enabled: true, screen: 'all', placement: 'top', cards: [{ title: 'A' }] });
  db.content = { copy: { 'home.slidingBanners.r1': row }, updated_at: 't1' };
  const body = { screen: 'all', layout: { order: ['trending', 'welcome-gifts'], hidden: [] }, updatedAt: 't1' };
  expect((await pageLayout.PUT(json(body))).status).toBe(200);
  expect((db.updated as { copy: Record<string, string> }).copy).toEqual({ 'home.slidingBanners.r1': row, 'home.pageOrder.all': JSON.stringify(body.layout) });

  db.updated = null;
  expect((await pageLayout.PUT(json({ ...body, updatedAt: 'old' }))).status).toBe(409);
  db.authorized = false;
  expect((await pageLayout.PUT(json(body))).status).toBe(401);
  expect(db.updated).toBeNull();
});

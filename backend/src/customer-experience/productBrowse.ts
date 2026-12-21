import { applyCustomerPrices } from '../lib/customerPrice.js';
import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';
import { PRODUCT_WITH_VARIANTS_SELECT } from '../routes/stores.js';
import { browsePage, deliveryStores, hydrateBrowse, optionalUuid } from './browse.js';
import { PREORDER_SLOT_SELECT } from '../lib/preorders.js';
import { premiumSectionKeys, withPremiumCard } from '../lib/premiumCards.js';
import {pageProducts,resolvePage,resolveGroup,groupedMatches,groupedProductPage} from './categoryPages.js';
export const productBrowseRouter = Router();
// Web storefront and future app clients use the same scoped catalogue DTO.
// Keyset pagination keeps large catalogues bounded without offset drift.
productBrowseRouter.get('/catalog', async (req, res, next) => {
  try {
    const stores = await deliveryStores(req.query);
    const page = browsePage(req.query, ['catalog-v1', stores]);
    if (!stores.length) { res.json({ products: [], nextCursor: null }); return; }
    let query = supabase.from('products').select(PRODUCT_WITH_VARIANTS_SELECT)
      .in('store_id', stores).eq('approval_status', 'approved').eq('customer_visible', true).eq('preorder_enabled', false)
      .is('quick_tab_key', null).order('id').limit(page.limit + 1);
    if (page.after) query = query.gt('id', page.after.id);
    const { data, error } = await query;
    if (error) throw error;
    const rows = (data ?? []) as unknown as { id: string }[];
    const selected = rows.slice(0, page.limit);
    res.json({ products: applyCustomerPrices(selected), nextCursor: rows.length > page.limit ? page.cursor({ id: selected.at(-1)!.id, score: 0 }) : null });
  } catch (error) { next(error); }
});
productBrowseRouter.get('/product/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
      throw new AppError(400, 'INVALID_PRODUCT', 'Choose a valid product.');
    const stores = await deliveryStores(req.query);
    const products = await hydrateBrowse([{ id }], stores, PRODUCT_WITH_VARIANTS_SELECT);
    res.json({ products: applyCustomerPrices(products), nextCursor: null });
  } catch (error) { next(error); }
});

productBrowseRouter.get('/search', async (req, res, next) => {
  try {
    const q = req.query.q;
    if (typeof q !== 'string' || q.trim().length < 2 || q.length > 100) throw new AppError(400, 'INVALID_SEARCH', 'Search must have 2–100 characters.');
    const stores = await deliveryStores(req.query);
    const page = browsePage(req.query, ['search-localized-v3', q.trim(), stores]);
    const { data, error } = stores.length ? await supabase.rpc('search_customer_product_matches', {
      p_stores: stores, p_query: q.trim(), p_after_score: page.after?.score ?? null, p_after_id: page.after?.id ?? null, p_limit: page.limit + 1,
    }) : { data: [], error: null };
    if (error) throw error;
    const rows = (data ?? []) as { id: string; score: number; matched_option_id?: string | null }[];
    const selected = rows.slice(0, page.limit);
    const products = await hydrateBrowse(selected, stores, PRODUCT_WITH_VARIANTS_SELECT) as unknown as Record<string, unknown>[];
    const matches = new Map(selected.map((row) => [row.id, row.matched_option_id ?? null]));
    res.json({ products: applyCustomerPrices(products.map((product) => ({ ...product, matched_option_id: matches.get(String(product.id)) ?? null }))),
      nextCursor: rows.length > page.limit ? page.cursor(selected.at(-1)!) : null });
  } catch (error) { next(error); }
});
// Trending = 7-day units sold, Most Bought = 30-day (product_popularity_daily).
export function popularityDays(value: unknown): 7 | 30 {
  if (value === undefined || value === '7') return 7;
  if (value === '30') return 30;
  throw new AppError(400, 'INVALID_WINDOW', 'Popularity window must be 7 or 30 days.');
}
productBrowseRouter.get('/popular', async (req, res, next) => {
  try {
    const days = popularityDays(req.query.days);
    const stores = await deliveryStores(req.query);
    const { data, error } = stores.length ? await supabase.rpc('popular_customer_product_ids', { p_stores: stores, p_days: days }) : { data: [], error: null };
    if (error) throw error;
    res.json(await hydrateBrowse(data ?? [], stores, PRODUCT_WITH_VARIANTS_SELECT));
  } catch (error) { next(error); }
});
// Biggest real discounts (original_price > price) across delivery stores, by %.
productBrowseRouter.get('/deals', async (req, res, next) => {
  try {
    const stores = await deliveryStores(req.query);
    const { data, error } = stores.length ? await supabase.rpc('deal_customer_product_ids', { p_stores: stores, p_limit: 20 }) : { data: [], error: null };
    if (error) throw error;
    res.json(await hydrateBrowse(data ?? [], stores, PRODUCT_WITH_VARIANTS_SELECT));
  } catch (error) { next(error); }
});
// Home section previews use products from the customer's delivery stores.
// Older app versions still request their saved manual picks.
productBrowseRouter.get('/home-picks', async (req, res, next) => {
  try {
    const stores = await deliveryStores(req.query);
    const supportsCategories = req.query.category_sources === '1';
    const [{ data, error }, premiumKeys] = stores.length ? await Promise.all([supabase.rpc(
      supportsCategories ? 'home_section_preview_ids' : 'home_pick_product_ids', { p_stores: stores },
    ), premiumSectionKeys()]) : [{ data: [], error: null }, new Set<string>()];
    if (error) throw error;
    const pins = (data ?? []) as { section_key: string; id: string }[];
    const ids = [...new Set(pins.map(pin => pin.id))].map(id => ({ id }));
    // Bound the PostgREST URL when many shelves have their own previews.
    const products = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      products.push(...await hydrateBrowse(ids.slice(offset, offset + 100), stores, PRODUCT_WITH_VARIANTS_SELECT));
    }
    const byId = new Map(products.map(row => [
      (row as unknown as { id: string }).id, supportsCategories ? applyCustomerPrices(row) : row,
    ]));
    const picks: Record<string, unknown[]> = {};
    for (const pin of pins) {
      const product = byId.get(pin.id);
      if (product) (picks[pin.section_key] ??= []).push(premiumKeys.has(pin.section_key) ? withPremiumCard(product) : product);
    }
    res.json(picks);
  } catch (error) { next(error); }
});
// "Bestsellers in your area" (migration 20261208090000): the admin-made tabs
// with their picked products, in order, keeping only products a store that
// delivers here has. Tabs left empty are dropped; nothing when switched off.
export const AREA_SHELF_MAX_PRODUCTS = 7;
type AreaTab = { id: string; name: string; image_url: string | null; area_shelf_products: { product_id: string; sort_order: number }[] };
export function areaShelfPayload(title: string, tabs: AreaTab[], products: Map<string, unknown>) {
  return { title, tabs: tabs.map(tab => ({ id: tab.id, name: tab.name, imageUrl: tab.image_url,
    products: [...tab.area_shelf_products].sort((a, b) => a.sort_order - b.sort_order)
      .map(pin => products.get(pin.product_id)).filter(Boolean).slice(0, AREA_SHELF_MAX_PRODUCTS) }))
    .filter(tab => tab.products.length > 0) };
}
productBrowseRouter.get('/area-bestsellers', async (req, res, next) => {
  try {
    const [{ data: shelf, error: shelfError }, { data: tabs, error: tabsError }] = await Promise.all([
      supabase.from('area_shelf').select('title, enabled').eq('id', 1).maybeSingle(),
      supabase.from('area_shelf_tabs').select('id, name, image_url, area_shelf_products(product_id, sort_order)')
        .eq('is_active', true).order('sort_order').order('created_at'),
    ]);
    if (shelfError || tabsError) throw shelfError ?? tabsError;
    const stores = shelf?.enabled ? await deliveryStores(req.query) : [];
    const rows = (tabs ?? []) as AreaTab[];
    const ids = [...new Set(rows.flatMap(tab => tab.area_shelf_products.map(pin => pin.product_id)))].map(id => ({ id }));
    if (!shelf?.enabled || !stores.length || !ids.length) { res.json({ title: shelf?.title ?? '', tabs: [] }); return; }
    const products = [];
    for (let offset = 0; offset < ids.length; offset += 100) products.push(...await hydrateBrowse(ids.slice(offset, offset + 100), stores, PRODUCT_WITH_VARIANTS_SELECT));
    const byId = new Map(products.map(row => [(row as unknown as { id: string }).id, applyCustomerPrices(row)]));
    res.json(areaShelfPayload(shelf.title, rows, byId));
  } catch (error) { next(error); }
});
// Home Pre-orders section: pre-order products from stores that deliver here,
// plus the delivery slots a customer picks from (lib/preorders.ts).
productBrowseRouter.get('/preorders', async (req, res, next) => {
  try {
    const stores = await deliveryStores(req.query);
    const [ids, slots] = await Promise.all([
      stores.length ? supabase.from('products').select('id').in('store_id', stores).eq('approval_status', 'approved').eq('customer_visible', true)
        .is('quick_tab_key', null)
        .eq('preorder_enabled', true).order('name').limit(40) : Promise.resolve({ data: [], error: null }),
      supabase.from('preorder_slots').select(PREORDER_SLOT_SELECT).eq('is_active', true).eq('kind', 'preorder').order('sort_order'),
    ]);
    if (ids.error) throw ids.error;
    if (slots.error) throw slots.error;
    res.json({ products: await hydrateBrowse(ids.data ?? [], stores, PRODUCT_WITH_VARIANTS_SELECT, true), slots: slots.data ?? [] });
  } catch (error) { next(error); }
});
productBrowseRouter.get('/category', async (req, res, next) => {
  try {
    const category = optionalUuid(req.query.category); const subcategory = optionalUuid(req.query.subcategory);
    if (!category && !subcategory) throw new AppError(400, 'INVALID_CATEGORY', 'Choose a category.');
    const type = req.query.type ?? ''; const brand = req.query.brand ?? ''; const sort = req.query.sort ?? 'recommended';
    if (typeof type !== 'string' || type.length > 100 || typeof brand !== 'string' || brand.length > 100 || !['recommended','price-low','price-high','discount'].includes(String(sort)))
      throw new AppError(400, 'INVALID_FILTER', 'Invalid product filter.');
    const stores = await deliveryStores(req.query);
    const veg = req.query.veg === '1'; const deals = req.query.deals === '1';
    const groupedProducts=await pageProducts(stores);
    const groupedCategory=category?resolvePage(category,groupedProducts):undefined;
    const groupedSubcategory=subcategory?resolveGroup(subcategory,groupedProducts):undefined;
    if(groupedCategory||groupedSubcategory){
      if(groupedCategory&&groupedSubcategory&&groupedCategory.id!==groupedSubcategory.page.id)throw new AppError(400,'INVALID_CATEGORY','Choose a subcategory within this page.');
      const target=groupedCategory??groupedSubcategory!.page;
      const available=groupedMatches(groupedProducts,target.id,groupedSubcategory?.group.name);
      const page=browsePage(req.query,['grouped-category-v1',target.id,groupedSubcategory?.group.id??null,type,brand,sort,veg,deals,stores]);
      const rows=groupedProductPage(available,{type,brand,veg,deals,sort:String(sort)},page.after,page.limit+1),selected=rows.slice(0,page.limit);
      res.json({products:applyCustomerPrices(await hydrateBrowse(selected,stores,PRODUCT_WITH_VARIANTS_SELECT)),facets:{types:[...new Set(available.map(p=>p.category))].sort(),brands:[...new Set(available.flatMap(p=>p.brand_name?[p.brand_name]:[]))].sort()},nextCursor:rows.length>page.limit?page.cursor(selected.at(-1)!):null});return;
    }
    const page = browsePage(req.query, ['category', category, subcategory, type, brand, sort, veg, deals, stores]);
    const [{ data, error }, facets] = stores.length ? await Promise.all([
      supabase.rpc('browse_customer_product_ids', { p_stores: stores, p_category: category, p_subcategory: subcategory, p_type: type, p_brand: brand,
        p_veg: veg, p_deals: deals, p_sort: sort, p_after_score: page.after?.score ?? null, p_after_id: page.after?.id ?? null, p_limit: page.limit + 1 }),
      supabase.rpc('customer_category_facets', { p_stores: stores, p_category: category, p_subcategory: subcategory }),
    ]) : [{ data: [], error: null }, { data: { types: [], brands: [] }, error: null }];
    if (error || facets.error) throw error || facets.error;
    const rows = (data ?? []) as { id: string; score: number }[]; const selected = rows.slice(0, page.limit);
    res.json({ products: applyCustomerPrices(await hydrateBrowse(selected, stores, PRODUCT_WITH_VARIANTS_SELECT)), facets: facets.data,
      nextCursor: rows.length > page.limit ? page.cursor(selected.at(-1)!) : null });
  } catch (error) { next(error); }
});

productBrowseRouter.get('/brand/:id', async (req, res, next) => {
  try {
    const brandId = optionalUuid(req.params.id);
    const { data: brand, error: brandError } = await supabase.from('brands')
      .select('id, name, logo_url, popular_image_url, popular_banner_url')
      .eq('id', brandId).eq('is_active', true).maybeSingle();
    if (brandError) throw brandError;
    if (!brand) throw new AppError(404, 'BRAND_NOT_FOUND', 'This brand is unavailable.');
    const stores = await deliveryStores(req.query);
    const page = browsePage(req.query, ['brand', brand.id, stores]);
    let products: unknown[] = [];
    let nextCursor: string | null = null;
    if (stores.length) {
      let query = supabase.from('products').select(PRODUCT_WITH_VARIANTS_SELECT)
        .eq('brand_id', brand.id).in('store_id', stores)
        .is('quick_tab_key', null)
        .eq('approval_status', 'approved').eq('customer_visible', true).eq('preorder_enabled', false)
        .order('id').limit(page.limit + 1);
      if (page.after) query = query.gt('id', page.after.id);
      const { data, error } = await query;
      if (error) throw error;
      const rows = data ?? [];
      products = applyCustomerPrices(rows.slice(0, page.limit));
      const last = rows[page.limit - 1];
      if (rows.length > page.limit && last) {
        nextCursor = page.cursor({ id: last.id, score: 0 });
      }
    }
    res.json({
      brand: { id: brand.id, name: brand.name, imageUrl: brand.popular_image_url ?? brand.logo_url, bannerUrl: brand.popular_banner_url ?? null },
      products,
      nextCursor,
    });
  } catch (error) { next(error); }
});

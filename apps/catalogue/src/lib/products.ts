// Product reads and writes for the catalogue site. Prices and packs go through
// save_catalogue_product as an admin save (p_store NULL, applies live); our
// extra per pack is written after it, like admin's saveVariantMarkups; name
// and photos follow the review rules in review.ts.
import 'server-only';
import { db } from './supabase';
import { packPrice } from './pricing';
import { productKey, sizeKey, type BulkDetails, type ExistingProduct } from './bulk';
import { planEdit, unitLabel, type ApprovalStatus, type PackInput, type ProductInput, type ReviewState, type UnitType } from './review';

const COLUMNS = 'id,store_id,name,unit,price,original_price,category,sub_category_id,image_url,extra_image_urls,approval_status,'
  + 'pending_changes,pending_image_url,pending_extra_image_urls,stock_quantity,stock_status,created_at,stores(name),'
  + 'product_variants(*)';
export const PAGE_SIZE = 30;

interface VariantRow { id: string; unit_type: UnitType; quantity: number; price: number; original_price: number | null; platform_markup: number | string | null; is_default: boolean; stock_quantity: number | null; created_at: string; option_id?: string | null }
type Row = ReviewState & {
  id: string; store_id: string; unit: string | null; price: number; original_price: number | null; category: string;
  sub_category_id: string | null; stock_quantity: number | null; stock_status: string | null;
  stores: { name: string } | null; product_variants: VariantRow[] | null;
};

// price = store price; finalPrice = what the customer pays (pricing.ts).
export interface CataloguePack { id: string; quantity: number; unitType: UnitType; price: number; mrp: number | null; markup: number; finalPrice: number; label: string; stock: number | null }

export interface CatalogueProduct {
  id: string; storeId: string; storeName: string; name: string; photos: string[];
  // Default pack first. price/finalPrice/mrp/unitLabel are the default pack's.
  packs: CataloguePack[]; price: number; finalPrice: number; mrp: number | null; unitLabel: string;
  category: string; subCategoryId: string | null; status: ApprovalStatus;
  // What the editor sent that is waiting for admin (live products only).
  pendingName: string | null; pendingPhotos: string[] | null;
  stockQuantity: number | null; inStock: boolean;
  // Why admin turned it down, when they said.
  rejectionReason?: string;
}

// The product's own packs (a type's own sizes are edited in admin): default
// pack first, then the order they were added.
const sortedVariants = (row: Row) => (row.product_variants ?? []).filter((v) => !v.option_id)
  .sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.created_at.localeCompare(b.created_at));

function map(row: Row): CatalogueProduct {
  const packs = sortedVariants(row).map((v): CataloguePack => {
    const price = Number(v.price);
    const mrp = v.original_price == null ? null : Number(v.original_price);
    const markup = Number(v.platform_markup ?? 0) || 0;
    return {
      id: v.id, quantity: Number(v.quantity), unitType: v.unit_type, price, mrp, markup,
      finalPrice: packPrice(price, mrp, markup)?.finalPrice ?? price, label: unitLabel(Number(v.quantity), v.unit_type), stock: v.stock_quantity,
    };
  });
  const first = packs[0];
  const pendingName = typeof row.pending_changes?.name === 'string' ? row.pending_changes.name : null;
  return {
    id: row.id, storeId: row.store_id, storeName: row.stores?.name ?? '', name: row.name,
    photos: [row.image_url, ...(row.extra_image_urls ?? [])].filter((u): u is string => !!u),
    packs, price: first?.price ?? Number(row.price), finalPrice: first?.finalPrice ?? Number(row.price), mrp: first ? first.mrp : row.original_price, unitLabel: first?.label ?? row.unit ?? '',
    category: row.category, subCategoryId: row.sub_category_id, status: row.approval_status,
    pendingName, pendingPhotos: row.pending_image_url ? [row.pending_image_url, ...(row.pending_extra_image_urls ?? [])] : null,
    stockQuantity: row.stock_quantity, inStock: row.stock_status !== 'out_of_stock',
  };
}

export class InputError extends Error {}

export async function listProducts(f: { storeId?: string; category?: string; status?: string; q?: string; page?: number }) {
  const page = Math.max(0, f.page ?? 0);
  let query = db.from('products').select(COLUMNS, { count: 'exact' }).order('created_at', { ascending: false }).range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
  if (f.storeId) query = query.eq('store_id', f.storeId);
  if (f.category) query = query.eq('category', f.category);
  if (f.q) query = query.ilike('name', `%${f.q.replace(/[%_,()\\]/g, ' ').trim()}%`);
  // Live (the default) = exactly what customers can see in the app: approved
  // and customer_visible (the same two filters the backend's customer feeds use).
  if (f.status === 'review') query = query.or('approval_status.eq.pending,pending_image_url.not.is.null,pending_changes.not.is.null');
  else if (f.status === 'rejected') query = query.eq('approval_status', 'rejected');
  else query = query.eq('approval_status', 'approved').eq('customer_visible', true);
  const { data, error, count } = await query;
  if (error) throw new Error('Could not load products.');
  const products = (data as unknown as Row[]).map(map);
  if (f.status === 'rejected') await addRejectionReasons(products);
  return { products, total: count ?? 0, pageSize: PAGE_SIZE };
}

// product_reviews needs migration 20261230180000; without it no reason shows.
async function addRejectionReasons(products: CatalogueProduct[]) {
  if (!products.length) return;
  const { data } = await db.from('product_reviews').select('product_id,reason').eq('decision', 'rejected')
    .in('product_id', products.map((p) => p.id)).order('reviewed_at', { ascending: true });
  const reasons = new Map((data ?? []).map((row) => [row.product_id as string, row.reason as string | null]));
  for (const product of products) product.rejectionReason = reasons.get(product.id) ?? undefined;
}

export async function getProduct(id: string): Promise<CatalogueProduct | null> {
  const { data } = await db.from('products').select(COLUMNS).eq('id', id).maybeSingle();
  return data ? map(data as unknown as Row) : null;
}

export async function listOptions() {
  const [stores, categories, subs] = await Promise.all([
    db.from('stores').select('id,name,district').order('name'),
    db.from('categories').select('id,name').eq('is_active', true).order('sort_order'),
    db.from('sub_categories').select('id,name,category_id').eq('is_active', true).order('sort_order'),
  ]);
  if (stores.error || categories.error || subs.error) throw new Error('Could not load stores and categories.');
  return { stores: stores.data, categories: categories.data, subCategories: subs.data };
}

async function categoryName(input: ProductInput): Promise<string> {
  const { data } = await db.from('categories').select('name').eq('id', input.categoryId).eq('is_active', true).maybeSingle();
  if (!data) throw new InputError('Choose an available category.');
  if (input.subCategoryId) {
    const { data: sub } = await db.from('sub_categories').select('id').eq('id', input.subCategoryId).eq('category_id', input.categoryId).maybeSingle();
    if (!sub) throw new InputError('That subcategory is not in the chosen category.');
  }
  return data.name;
}

// save_catalogue_product's pack list: the first becomes the default pack,
// packs sent with their id keep their stock count, packs left out are removed.
const variants = (packs: PackInput[]) => packs.map((p) => ({
  ...(p.id ? { id: p.id } : {}), unit_type: p.unitType, quantity: p.quantity, price: p.price, original_price: p.mrp,
}));
const packFields = (input: ProductInput, category: string) => ({
  unit: unitLabel(input.packs[0].quantity, input.packs[0].unitType), price: input.packs[0].price, original_price: input.packs[0].mrp,
  category, sub_category_id: input.subCategoryId,
});

// Our extra per pack sits outside save_catalogue_product (partner saves never
// touch it), matched by size like admin's saveVariantMarkups.
async function saveMarkups(productId: string, packs: PackInput[]): Promise<void> {
  const saved = (await getProduct(productId))?.packs;
  for (const p of packs) {
    const pack = saved?.find((s) => s.unitType === p.unitType && s.quantity === p.quantity);
    const { error } = pack ? await db.from('product_variants').update({ platform_markup: p.markup }).eq('id', pack.id) : { error: true };
    if (error) throw new Error('Product saved, but our extra price was not. Open it and save again.');
  }
}

async function save(id: string | null, fields: Record<string, unknown>, variants: unknown[]): Promise<string> {
  const { data, error } = await db.rpc('save_catalogue_product', { p_product: id, p_store: null, p_fields: fields, p_variants: variants });
  if (error) {
    if (['P0400', 'P0404', 'P0409'].includes(error.code)) throw new InputError(error.message);
    throw new Error('Could not save the product.');
  }
  return data as string;
}

// New product: always 'pending', so customers never see it before admin approves.
export async function createProduct(input: ProductInput, email: string): Promise<CatalogueProduct> {
  const { data: store } = await db.from('stores').select('id').eq('id', input.storeId).maybeSingle();
  if (!store) throw new InputError('Choose a store.');
  const { data: dupes } = await db.from('products').select('id').eq('store_id', input.storeId).ilike('name', input.name.replace(/[%_\\]/g, '\\$&')).limit(1);
  if (dupes?.length) throw new InputError('This store already has a product with that name.');
  const category = await categoryName(input);
  const id = await save(null, {
    ...packFields(input, category), store_id: input.storeId, name: input.name, image_url: input.photos[0], approval_status: 'pending',
  }, variants(input.packs.map((p) => ({ ...p, id: null }))));
  const { error } = await db.from('products').update({ extra_image_urls: input.photos.slice(1), submitted_by: email }).eq('id', id);
  if (error) throw new Error('Product saved, but its extra photos could not be attached. Open it and save again.');
  await saveMarkups(id, input.packs);
  return (await getProduct(id))!;
}

// Edit: packs and category apply now; name/photos per review.ts.
export async function updateProduct(id: string, input: ProductInput): Promise<{ product: CatalogueProduct; queued: string[] }> {
  const { data } = await db.from('products').select(COLUMNS).eq('id', id).maybeSingle();
  if (!data) throw new InputError('Product not found.');
  const row = data as unknown as Row;
  const category = await categoryName(input);
  // Only this product's own pack ids are kept; anything else is a new pack.
  const own = new Set(sortedVariants(row).map((v) => v.id));
  const packs = input.packs.map((p) => ({ ...p, id: p.id && own.has(p.id) ? p.id : null }));
  await save(id, packFields(input, category), variants(packs));
  await saveMarkups(id, packs);
  const plan = planEdit(row, input);
  if (Object.keys(plan.live).length) {
    const { error } = await db.from('products').update(plan.live).eq('id', id);
    if (error) throw new Error('Price saved, but the name/photo change could not be saved. Try again.');
  }
  return { product: (await getProduct(id))!, queued: plan.queued };
}

// What a store already has, so bulk upload skips it before sending any photo.
export async function existingProducts(storeId: string, email: string): Promise<ExistingProduct[]> {
  const found: ExistingProduct[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('products').select('name,submitted_by,product_variants(quantity,unit_type,option_id)')
      .eq('store_id', storeId).order('id').range(from, from + 999);
    if (error) throw new Error('Could not check the store’s products.');
    for (const row of data as { name: string; submitted_by: string | null; product_variants: { quantity: number; unit_type: string; option_id: string | null }[] | null }[]) {
      found.push({
        key: productKey(row.name), mine: row.submitted_by === email,
        sizes: (row.product_variants ?? []).filter((v) => !v.option_id).map((v) => sizeKey(Number(v.quantity), v.unit_type)),
      });
    }
    if (data.length < 1000) return found;
  }
}

// One bulk product: checked like createProduct, saved by one database function
// that never adds the same name to a store twice. Always 'pending'.
export async function createBulkProduct(input: ProductInput, stocks: number[], defaulted: boolean[], nameKn: string, email: string, details: BulkDetails): Promise<{ id: string; created: boolean; mine: boolean }> {
  const category = await categoryName(input);
  if (!input.subCategoryId) throw new InputError('Choose a subcategory.');
  const { data, error } = await db.rpc('create_bulk_product', {
    p_email: email,
    p_fields: { ...packFields(input, category), store_id: input.storeId, name: input.name, image_url: input.photos[0], extra_image_urls: input.photos.slice(1),
      ...(details.localName ? { local_name: details.localName } : {}), ...(details.description ? { description: details.description } : {}),
      ...(details.isVeg === null ? {} : { is_veg: details.isVeg }) },
    p_variants: variants(input.packs.map((p) => ({ ...p, id: null }))).map((pack, i) => ({ ...pack, stock_quantity: stocks[i], stock_defaulted: defaulted[i] })),
    p_name_kn: nameKn || null,
  });
  if (error) {
    if (['P0400', 'P0404', 'P0409', 'P0431'].includes(error.code)) throw new InputError(error.message);
    if (error.code === 'PGRST202') throw new Error('Bulk upload needs the database update (migration 20261230180000).');
    throw new Error('Could not save the product.');
  }
  const saved = data as { id: string; created: boolean; mine: boolean };
  // The database function does not take ingredients. Also runs on a retry, so
  // a lost write is filled in; an approved or already filled one is left alone.
  if (saved.mine && details.ingredients) {
    const { error: ingredientsError } = await db.from('products').update({ ingredients: details.ingredients })
      .eq('id', saved.id).eq('approval_status', 'pending').is('ingredients', null);
    if (ingredientsError) throw new Error('Saved, but not its ingredients. Upload again to retry.');
  }
  return saved;
}

import { createHash } from 'node:crypto';
import type { Product } from '../types';
interface Category {
  id: string;
}
interface Cursor {
  v: 1;
  scope: string;
  index: number;
  after: string | null;
  categories: string;
}
const get = async <T>(base: string, path: string, signal: AbortSignal): Promise<T> => {
  const response = await fetch(`${base}${path}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'GloceriesWeb/1.0' },
    cache: 'no-store',
    redirect: 'error',
    signal,
  });
  if (!response.ok) throw new Error('Catalogue unavailable');
  return response.json();
};
// Compatibility for a deployed customer API that predates /browse/catalog.
// Uses its existing scoped/price-adjusted feeds and signed category cursors;
// never queries a database directly or invents a product/price.
export async function compatibleCatalogue(base: string, query: URLSearchParams) {
  const deadline = AbortSignal.timeout(12000);
  const lat = Number(query.get('lat')),
    lng = Number(query.get('lng'));
  if (
    !query.has('lat') ||
    !query.has('lng') ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    Math.abs(lat) > 90 ||
    Math.abs(lng) > 180
  )
    throw new Error('Choose a delivery location.');
  const scope = createHash('sha256')
    .update(JSON.stringify([lat, lng]))
    .digest('hex')
    .slice(0, 16);
  const categories = await get<Category[]>(base, '/categories', deadline);
  const directory = createHash('sha256')
    .update(JSON.stringify(categories.map((c) => c.id)))
    .digest('hex')
    .slice(0, 16);
  const encode = (index: number, after: string | null) =>
    Buffer.from(JSON.stringify({ v: 1, scope, index, after, categories: directory })).toString(
      'base64url',
    );
  const supplied = query.get('after');
  if (!supplied) {
    const products = await get<Product[]>(
      base,
      `/stores/products/catalog?${new URLSearchParams({ lat: String(lat), lng: String(lng) })}`,
      deadline,
    );
    return { products, nextCursor: categories.length ? encode(0, null) : null };
  }
  if (supplied.length > 2048) throw new Error('Refresh the catalogue.');
  let cursor: Cursor;
  try {
    cursor = JSON.parse(Buffer.from(supplied, 'base64url').toString());
  } catch {
    throw new Error('Refresh the catalogue.');
  }
  if (
    cursor.v !== 1 ||
    cursor.scope !== scope ||
    cursor.categories !== directory ||
    !Number.isSafeInteger(cursor.index) ||
    cursor.index < 0 ||
    cursor.index > categories.length ||
    !(cursor.after === null || (typeof cursor.after === 'string' && cursor.after.length <= 1024))
  )
    throw new Error('Refresh the catalogue.');
  const products: Product[] = [];
  let index = cursor.index,
    after = cursor.after;
  // Bound work for sparse categories. An empty page can still carry a cursor;
  // clients may continue without skipping any category or dropping products.
  for (let reads = 0; reads < 6 && index < categories.length && products.length < 30; reads++) {
    const params = new URLSearchParams({
      lat: String(lat),
      lng: String(lng),
      category: categories[index].id,
      limit: String(30 - products.length),
    });
    if (after) params.set('after', after);
    const page = await get<{ products: Product[]; nextCursor: string | null }>(
      base,
      `/browse/category?${params}`,
      deadline,
    );
    products.push(...page.products);
    after = page.nextCursor;
    if (!after) index++;
  }
  return { products, nextCursor: index < categories.length ? encode(index, after) : null };
}

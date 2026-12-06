// "Bestsellers in your area" (backend migration 20261208090000): validation
// shared by the admin API routes.
export const AREA_SHELF_MAX_PRODUCTS = 7;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AreaShelfTab { id: string; name: string; imageUrl: string | null; isActive: boolean; sortOrder: number; productIds: string[] }
export interface AreaShelf { title: string; enabled: boolean; tabs: AreaShelfTab[] }

export function tabName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (name.length < 1 || name.length > 40) throw new Error('Tab name must be 1–40 characters.');
  return name;
}
export function imageUrl(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (typeof value !== 'string' || !/^https:\/\//.test(value) || value.length > 2000) throw new Error('Image must be an https link.');
  return value;
}
export function shelfTitle(value: unknown): string {
  const title = typeof value === 'string' ? value.trim() : '';
  if (title.length < 1 || title.length > 60) throw new Error('Title must be 1–60 characters.');
  return title;
}
export function productIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.some((id) => typeof id !== 'string' || !UUID.test(id))) throw new Error('Choose products from the list.');
  const ids = [...new Set(value as string[])];
  if (ids.length > AREA_SHELF_MAX_PRODUCTS) throw new Error(`A tab can show at most ${AREA_SHELF_MAX_PRODUCTS} products.`);
  return ids;
}

import { createHash } from 'node:crypto';
import type { Request } from 'express';
import { supabase } from '../db/supabase.js';
import { nearbyStores, readCoordinates } from '../discovery/nearbyStores.js';
import { AppError } from '../lib/errors.js';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function deliveryStores(query: Request['query']): Promise<string[]> {
  if (query.lat === undefined && query.lng === undefined) return [];
  const { lat, lng, zoneId } = readCoordinates(query);
  return (await nearbyStores(lat, lng, zoneId, 20, null, true)).map((s: Record<string, unknown>) => String(s.id));
}
export function browsePage(query: Request['query'], scope: unknown) {
  const fingerprint = createHash('sha256').update(JSON.stringify(scope)).digest('hex').slice(0, 32);
  const limit = query.limit === undefined ? 30 : Number(query.limit);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 60) throw new AppError(400, 'INVALID_PAGE', 'Invalid page size.');
  let after: { id: string; score: number } | null = null;
  if (query.after) {
    try {
      if (typeof query.after !== 'string' || query.after.length > 1024) throw new Error();
      const value = JSON.parse(Buffer.from(query.after, 'base64url').toString());
      if (value.scope !== fingerprint || typeof value.id !== 'string' || !UUID.test(value.id) || !Number.isFinite(value.score)) throw new Error();
      after = value;
    } catch { throw new AppError(400, 'INVALID_CURSOR', 'Refresh this product list.'); }
  }
  return { limit, after, cursor: (row: { id: string; score: number }) => Buffer.from(JSON.stringify({ ...row, scope: fingerprint })).toString('base64url') };
}
// Pre-order products show only in the Home Pre-orders section (preorder = true).
export async function hydrateBrowse(ids: { id: string }[], stores: string[], fields: string, preorder = false) {
  if (!ids.length || !stores.length) return [];
  const { data, error } = await supabase.from('products').select(fields).in('id', ids.map(r => r.id)).in('store_id', stores)
    .eq('approval_status', 'approved').eq('customer_visible', true).eq('preorder_enabled', preorder);
  if (error) throw error;
  const byId = new Map<string, Record<string, unknown>[]>();
  for (const row of (data ?? []) as unknown as Record<string, unknown>[]) {
    const key = String(row.id);
    const list = byId.get(key);
    if (list) list.push(row);
    else byId.set(key, [row]);
  }
  return ids.flatMap(entry => byId.get(entry.id) ?? []);
}
// Bound each PostgREST .in(...) URL length while fetching multiple chunks in parallel.
export async function hydrateBrowseInChunks(ids: { id: string }[], stores: string[], fields: string, preorder = false, chunkSize = 100) {
  if (!ids.length || !stores.length) return [];
  if (ids.length <= chunkSize) return hydrateBrowse(ids, stores, fields, preorder);
  const chunks: { id: string }[][] = [];
  for (let offset = 0; offset < ids.length; offset += chunkSize) {
    chunks.push(ids.slice(offset, offset + chunkSize));
  }
  const results = await Promise.all(chunks.map(chunk => hydrateBrowse(chunk, stores, fields, preorder)));
  return results.flat();
}
export function optionalUuid(value: unknown, kind: 'category' | 'brand' = 'category'): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' || !UUID.test(value)) throw new AppError(400, `INVALID_${kind.toUpperCase()}`, `Invalid ${kind}.`);
  return value;
}

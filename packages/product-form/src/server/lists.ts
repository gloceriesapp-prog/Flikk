// Brand list and item-name suggestions for the shared product form.

import type { SupabaseClient } from '@supabase/supabase-js';
import { CATALOGUE_ITEM_SELECT, containsPattern, toCatalogueItem, type CatalogueItemRow } from '../lib/catalogueItems';

export type BrandRow = { id: string; name: string; logo_url: string | null; is_active: boolean };
export const BRAND_SELECT = 'id, name, logo_url, is_active';
export const toBrandEntry = (row: BrandRow) => ({ id: row.id, name: row.name, logoUrl: row.logo_url ?? undefined, isActive: row.is_active });

export async function listBrands(db: SupabaseClient): Promise<Response> {
  const { data, error } = await db.from('brands').select(BRAND_SELECT).order('name');
  if (error) {
    console.error('Brands read failed', error.code);
    return Response.json({ error: 'Could not load brands.' }, { status: 500 });
  }
  return Response.json((data as BrandRow[]).map(toBrandEntry));
}

export async function searchCatalogueItems(db: SupabaseClient, request: Request): Promise<Response> {
  const pattern = containsPattern(new URL(request.url).searchParams.get('q') ?? '');
  if (!pattern) return Response.json([]);
  const { data, error } = await db.from('catalogue_item_status').select(CATALOGUE_ITEM_SELECT)
    .ilike('name', pattern).order('added').order('name').limit(8);
  if (error) {
    console.error('Catalogue search failed', error.code);
    return Response.json({ error: 'Could not search items.' }, { status: 500 });
  }
  return Response.json((data as CatalogueItemRow[]).map(toCatalogueItem));
}

// Public photo uploads go through the authenticated backend to R2.
// The returned verified HTTPS URL is persisted on the product record;
// the mobile app never receives storage credentials.

import { apiRequest } from './client';
import type { BackendVariantInput } from '../screens/catalog/data';

// `upscale` is only sent when the owner ticks "Improve quality"; the reply then
// says what happened.
export async function uploadProductPhoto(base64: string, contentType: string, upscale = false): Promise<{ url: string; assetId: string; upscale?: 'applied' | 'not_needed' | 'unavailable' }> {
  return apiRequest('/partner/product-photo', { method: 'POST', body: { base64, contentType, ...(upscale ? { upscale: true } : {}) } });
}

// Real PATCH/DELETE — backend/src/routes/partner.ts's own PATCH/DELETE
// /products/:id, both scoped to the caller's own store_id server-side.
// PATCH is partial: fields left out are not changed.
export interface UpdateProductBody {
  name?: string;
  category?: string;
  imageUrl?: string | null;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock';
  variants?: BackendVariantInput[];
}

export async function updateProductApi(productId: string, body: UpdateProductBody): Promise<unknown> {
  return apiRequest(`/partner/products/${productId}`, { method: 'PATCH', body });
}

// After an "out of stock" reject: switch the missing products off so the next
// customer can't order them. The reject already went through, so this never
// throws; false means at least one product still needs fixing in Inventory.
export async function markOutOfStock(productIds: readonly string[]): Promise<boolean> {
  const results = await Promise.allSettled(productIds.map(productId => updateProductApi(productId, { stockStatus: 'out_of_stock' })));
  return results.every(result => result.status === 'fulfilled');
}

export const STOCK_MARK_FAILED = "The order was rejected, but some items couldn't be marked out of stock. Please update them in Inventory.";

export async function deleteProductApi(productId: string): Promise<void> {
  await apiRequest(`/partner/products/${productId}`, { method: 'DELETE' });
}

export interface CatalogueCategory {
  id: string;
  name: string;
  subCategories: { id: string; name: string }[];
}

export interface CatalogueSuggestion {
  id: string;
  name: string;
  categoryId: string;
  subCategoryId: string;
}

export function getCatalogueCategories(signal: AbortSignal) {
  return apiRequest<CatalogueCategory[]>('/partner/catalogue/categories', { signal });
}

export function searchCatalogueSuggestions(query: string, signal: AbortSignal) {
  return apiRequest<CatalogueSuggestion[]>(`/partner/catalogue/suggestions?q=${encodeURIComponent(query)}`, { signal });
}

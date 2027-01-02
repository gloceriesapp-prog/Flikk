// Creates a product from the shared form's body. Everything is validated, and
// prices are computed, here on the server. `policy` says who is saving: admin's
// products go live; an editor's wait for admin approval.

import type { SupabaseClient } from '@supabase/supabase-js';
import { toIngredients, toNutrition } from '../lib/nutrition';
import { checkPhotoCount, toBrand, toCatalogueItemLink, toCommissionWaiver, toCutOptions, toExtraImageUrls, toMorningSlot, toPreorder, toProductOptions, toProductRow, toServingOptions, toSlotDelivery, toUnitPriceFlag, toVariantMarkups, toVariantPayload, validateProductInput, type ProductWriteInput } from '../lib/productValidation';
import { CatalogueSaveError, createCatalogueSave } from './catalogueSave';

export interface CreatePolicy {
  approvalStatus: 'approved' | 'pending';
  // The editor's email, kept on the product for admin.
  submittedBy?: string;
  // An editor may only attach photos uploaded to our own product folder.
  isAllowedPhoto?: (url: string) => boolean;
  // Admin adding straight into a quick category (already resolved by the caller).
  quickTab?: { key: string; category: string };
}

// The catalogue site: always hidden until admin approves, photos from our own
// folder only, and never a quick category (Home sections and premium photos are
// separate admin-only calls that this save does not make).
export const editorPolicy = (email: string, isAllowedPhoto: (url: string) => boolean): CreatePolicy =>
  ({ approvalStatus: 'pending', submittedBy: email, isAllowedPhoto });

export async function createProductRecord(db: SupabaseClient, body: unknown, policy: CreatePolicy): Promise<string> {
  const save = createCatalogueSave(db);
  const input: Partial<ProductWriteInput> = { ...((body ?? {}) as Partial<ProductWriteInput>) };
  if (policy.quickTab) {
    input.category = policy.quickTab.category;
    input.subCategoryId = null;
    input.catalogueItemId = null;
  } else {
    input.category = await save.resolveCatalogueCategory(input.subCategoryId);
  }
  validateProductInput(input);
  // An editor only creates: an id from another product must never be reused.
  if (policy.submittedBy) {
    input.variants = input.variants.map((variant) => ({ ...variant, id: null }));
    input.options = input.options?.map((option) => ({ ...option, id: null, packs: option.packs?.map((pack) => ({ ...pack, id: null })) }));
  }
  // Products without a photo are never shown in the apps.
  if (!input.imageUrl?.trim()) throw new Error('Add a photo for this product.');

  // Everything is validated before anything is written.
  const extraImageUrls = toExtraImageUrls(input);
  checkPhotoCount(input.imageUrl, extraImageUrls);
  const options = toProductOptions(input);
  const nutrition = toNutrition(input);
  const ingredients = toIngredients(input);
  const extras = { ...(extraImageUrls ? { extra_image_urls: extraImageUrls } : {}), ...toCutOptions(input), ...toCommissionWaiver(input), ...toUnitPriceFlag(input), ...toMorningSlot(input), ...toSlotDelivery(input), ...toServingOptions(input), ...toPreorder(input), ...toBrand(input), ...toCatalogueItemLink(input) };
  const row = { ...toProductRow(input), approval_status: policy.approvalStatus };
  const variants = toVariantPayload(input.variants);
  const markups = toVariantMarkups(input.variants);

  if (policy.isAllowedPhoto) {
    const photos = [input.imageUrl, ...(extraImageUrls ?? []), ...(options ?? []).flatMap((option) => [option.image_url, ...(option.extra_image_urls ?? [])])];
    if (!photos.every((url) => !url || policy.isAllowedPhoto!(url))) throw new CatalogueSaveError(400, 'Upload photos from this site only.');
    const { data: same } = await db.from('products').select('id').eq('store_id', row.store_id)
      .ilike('name', String(row.name).replace(/[%_\\]/g, '\\$&')).limit(1);
    if (same?.length) throw new CatalogueSaveError(409, 'This store already has a product with that name.');
  }

  let productId: string;
  if (policy.quickTab) {
    if (input.preorderEnabled) throw new Error('Quick category products use standard ordering.');
    const { data, error } = await db.rpc('create_quick_tab_product', {
      p_tab: policy.quickTab.key, p_fields: row, p_variants: variants, p_extras: extras,
      p_markups: markups, p_options: options ?? null,
    });
    if (error?.code === 'P0400') throw new CatalogueSaveError(400, error.message);
    if (error?.code === 'PGRST202' && error.message.includes('create_quick_tab_product')) {
      throw new CatalogueSaveError(503, 'Creating quick category products requires the database update.');
    }
    if (error?.code === '23505' && error.message.includes('products_quick_tab_store_name_unique')) {
      throw new CatalogueSaveError(409, 'This product already exists for this store in this quick category. Select it from the product list.');
    }
    if (error) {
      console.error('Quick category product create failed', error.code);
      throw new CatalogueSaveError(503, 'Could not create the quick category product. Try again.');
    }
    productId = data as string;
  } else {
    productId = await save.saveCatalogueProduct(null, row, variants);
    await save.saveProductExtras(productId, extras);
    await save.saveVariantMarkups(productId, markups);
    if (options) await save.saveProductOptions(productId, options);
  }

  await save.saveProductNutrition(productId, nutrition);
  await save.saveProductIngredients(productId, ingredients);
  if (policy.submittedBy) {
    const { error } = await db.from('products').update({ submitted_by: policy.submittedBy }).eq('id', productId);
    if (error) console.error('Could not record who added the product', error.code);
  }
  return productId;
}

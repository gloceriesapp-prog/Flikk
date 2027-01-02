// Server-side update for one product — same service_role rationale as
// app/api/products/route.ts's own note. The product row and its packs are
// saved in ONE transaction by save_catalogue_product (lib/catalogueSave.ts):
// packs are diffed by id/size, so editing a price keeps every pack's
// counted stock, and removing a pack an active order reserves is refused
// (409) without touching the product row.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { CatalogueSaveError, catalogueErrorStatus, resolveCatalogueCategory, saveCatalogueProduct, saveProductExtras, saveProductIngredients, saveProductNutrition, saveProductOptions, saveVariantMarkups } from '@/lib/catalogueSave';
import { toIngredients, toNutrition } from '@/lib/nutrition';
import { productColumns, mapRowToProduct, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';
import { checkPhotoCount, toCommissionWaiver, toCutOptions, toExtraImageUrls, toProductOptions, toBrand, toCatalogueItemLink, toPreorder, toMorningSlot, toSlotDelivery, toServingOptions, toUnitPriceFlag, toVariantMarkups, toProductRow, toVariantPayload, validateProductInput, type ProductWriteInput } from '@/lib/productValidation';

// Moving a product to another store waits until no order for it is in
// progress: that order is packed and paid out at the store it was placed with.
async function assertStoreMoveAllowed(productId: string, storeId: string) {
  const { data: current, error } = await supabaseAdmin.from('products').select('store_id').eq('id', productId).maybeSingle();
  if (error) throw error;
  if (!current || current.store_id === storeId) return;
  const { data: open, error: openError } = await supabaseAdmin.rpc('product_has_open_orders', { p_product: productId });
  if (openError) throw openError;
  if (open) throw new CatalogueSaveError(409, 'This product has an order in progress. Move it to another store after that order is delivered or cancelled.');
}

export async function PATCH(request: Request, ctx: RouteContext<'/api/products/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = await request.json().catch(() => null);

  try {
    const input: Partial<ProductWriteInput> = body ?? {};
    if (input.imageStyle !== undefined && input.imageStyle !== 'none' && input.imageStyle !== 'standard') throw new Error('Invalid image style.');
    // Filed products take their category from the sub-category. A save that
    // sends none (e.g. Approvals' photo Replace on an older, unfiled product)
    // keeps its label; the edit form and approval still require filing it.
    if (input.subCategoryId) input.category = await resolveCatalogueCategory(input.subCategoryId);
    validateProductInput(input);
    if (input.storeId) await assertStoreMoveAllowed(id, input.storeId);

    // toProductRow always writes image_url, so the admin's chosen image
    // supersedes any partner-submitted pending photo — clear it in the same
    // save (see app/api/products/[id]/image-review for the review path).
    const extraImageUrls = toExtraImageUrls(input);
    if (extraImageUrls) {
      // A product that already has more than the limit keeps them.
      const { data: saved } = await supabaseAdmin.from('products').select('image_url, extra_image_urls').eq('id', id).maybeSingle();
      const had = (saved?.image_url ? 1 : 0) + ((saved?.extra_image_urls as string[] | null)?.length ?? 0);
      checkPhotoCount(input.imageUrl, extraImageUrls, had);
    }
    // Validated before anything is written.
    const options = toProductOptions(input);
    const nutrition = toNutrition(input);
    const ingredients = toIngredients(input);
    const extras = { ...(input.imageStyle ? { premium_image_url: null } : {}), ...(extraImageUrls ? { extra_image_urls: extraImageUrls } : {}), ...toCutOptions(input), ...toCommissionWaiver(input), ...toUnitPriceFlag(input), ...toMorningSlot(input), ...toSlotDelivery(input), ...toServingOptions(input), ...toPreorder(input), ...toBrand(input), ...toCatalogueItemLink(input) };
    await saveCatalogueProduct(id, { ...toProductRow(input), pending_image_url: null }, toVariantPayload(input.variants), input.imageStyle);
    await saveProductExtras(id, extras);
    await saveProductNutrition(id, nutrition);
    await saveProductIngredients(id, ingredients);
    // The queued extras go with the queued cover, or they would join a later
    // approval. Best effort: the column needs migration 20261221100000.
    await supabaseAdmin.from('products').update({ pending_extra_image_urls: null }).eq('id', id).not('pending_extra_image_urls', 'is', null);
    await saveVariantMarkups(id, toVariantMarkups(input.variants));
    if (options) await saveProductOptions(id, options);

    const { data, error: refetchError } = await withQuickTabScope(scoped =>
      supabaseAdmin.from('products').select(productColumns(scoped)).eq('id', id).single());
    if (refetchError) throw refetchError;

    return NextResponse.json(mapRowToProduct(data as unknown as ProductRow));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save changes.';
    return NextResponse.json({ error: message }, { status: catalogueErrorStatus(err) });
  }
}

const HAS_ORDERS_MESSAGE =
  "This product has past orders and can't be deleted — set it to Out of stock instead.";

export async function DELETE(_request: Request, ctx: RouteContext<'/api/products/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    // order_items.product_id references products(id) with NO cascade — a
    // product that's ever been ordered is audit/financial history and must
    // never be hard-deleted (same real-history reasoning as the promo-codes
    // route's note on promo_redemptions). Deactivating via Out of stock is the
    // real fix for "stop selling this."
    // All checked before the packs go, so a refused delete changes nothing.
    for (const table of ['order_items', 'inventory_reservations', 'product_popularity_daily']) {
      const { count, error: countError } = await supabaseAdmin
        .from(table)
        .select('product_id', { count: 'exact', head: true })
        .eq('product_id', id);
      if (countError) throw countError;
      if ((count ?? 0) > 0) return NextResponse.json({ error: HAS_ORDERS_MESSAGE }, { status: 409 });
    }

    // product_variants.product_id also has no cascade, so clear the packs
    // first; festival/wishlist references do cascade and need no handling.
    const { error: variantError } = await supabaseAdmin.from('product_variants').delete().eq('product_id', id);
    if (variantError) throw variantError;

    const { error } = await supabaseAdmin.from('products').delete().eq('id', id);
    if (error) {
      // Any other no-cascade reference (e.g. inventory_reservations,
      // product_popularity_daily) means real history too — treat as 409.
      if (error.code === '23503') return NextResponse.json({ error: HAS_ORDERS_MESSAGE }, { status: 409 });
      throw error;
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not delete product.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

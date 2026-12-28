// The product save lives in packages/product-form (shared with the catalogue
// site); this binds it to admin's database client.

import { supabaseAdmin } from '@/lib/supabase/admin';
import type { HomeContentKey } from '@/lib/homeContent';
import { CatalogueSaveError, createCatalogueSave } from '../../../../packages/product-form/src/server/catalogueSave';

export { CatalogueSaveError, catalogueErrorStatus, type ProductExtras } from '../../../../packages/product-form/src/server/catalogueSave';
export const { saveCatalogueProduct, saveProductExtras, saveProductNutrition, saveProductIngredients, saveVariantMarkups, saveProductOptions, resolveCatalogueCategory } = createCatalogueSave(supabaseAdmin);

export async function resolveQuickTabCategory(tab: HomeContentKey): Promise<string> {
  const { data, error } = await supabaseAdmin.from('home_content').select('content->>tabTitle').eq('tab_key', tab).maybeSingle();
  if (error) throw new CatalogueSaveError(503, 'Could not load this quick category.');
  if (data?.tabTitle?.trim()) return data.tabTitle.trim();

  if (tab.startsWith('custom-')) {
    const { data: custom, error: customError } = await supabaseAdmin.from('home_tabs')
      .select('name').eq('id', tab.slice(7)).maybeSingle();
    if (customError) throw new CatalogueSaveError(503, 'Could not load this quick category.');
    if (custom?.name?.trim()) return custom.name.trim();
  }
  throw new CatalogueSaveError(404, 'This quick category no longer exists.');
}

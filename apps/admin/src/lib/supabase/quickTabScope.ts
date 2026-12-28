type DatabaseError = { code: string; message: string };

// False once Postgres reports products.slot_delivery missing (per server process).
export let slotDeliveryColumn = true;
// False once Postgres reports the contact-shadow columns missing (migration
// 20261212090000 not applied yet): the product list still loads, without them.
export let shadowColumns = true;
export let customerVisibilityColumn = true;
// False once Postgres reports products.nutrition missing (migration 20261227100000).
export let nutritionColumn = true;
// False once Postgres reports products.ingredients missing (migration 20261228100000).
export let ingredientsColumn = true;

export async function withQuickTabScope<T extends { error: DatabaseError | null }>(
  read: (scoped: boolean) => PromiseLike<T>,
) {
  let result = await read(true);
  if (result.error?.code === '42703' && /\bcustomer_visible\b/.test(result.error.message)) {
    customerVisibilityColumn = false;
    result = await read(true);
  }
  // Fish delivery type (migration 20261207120000) may not be applied yet:
  // read without it rather than failing the whole product list.
  if (result.error?.code === '42703' && /\bslot_delivery\b/.test(result.error.message)) {
    slotDeliveryColumn = false;
    result = await read(true);
  }
  if (result.error?.code === '42703' && /\b(image_has_alpha|shadow_enabled|original_image_url)\b/.test(result.error.message)) {
    shadowColumns = false;
    result = await read(true);
  }
  if (result.error?.code === '42703' && /\bnutrition\b/.test(result.error.message)) {
    nutritionColumn = false;
    result = await read(true);
  }
  if (result.error?.code === '42703' && /\bingredients\b/.test(result.error.message)) {
    ingredientsColumn = false;
    result = await read(true);
  }
  // Older schemas have no scoped products. Fall back only when Postgres
  // confirms the column is missing, never for access or network failures.
  if (result.error?.code === '42703' && /\bcolumn\b[^\n]*\bquick_tab_key\b[^\n]*does not exist/i.test(result.error.message)) {
    return { ...await read(false), supportsQuickTabScope: false };
  }
  return { ...result, supportsQuickTabScope: true };
}

type DatabaseError = { code: string; message: string };

// False once Postgres reports products.slot_delivery missing (per server process).
export let slotDeliveryColumn = true;

export async function withQuickTabScope<T extends { error: DatabaseError | null }>(
  read: (scoped: boolean) => PromiseLike<T>,
) {
  let result = await read(true);
  // Fish delivery type (migration 20261207120000) may not be applied yet:
  // read without it rather than failing the whole product list.
  if (result.error?.code === '42703' && /\bslot_delivery\b/.test(result.error.message)) {
    slotDeliveryColumn = false;
    result = await read(true);
  }
  // Older schemas have no scoped products. Fall back only when Postgres
  // confirms the column is missing, never for access or network failures.
  if (result.error?.code === '42703' && /\bcolumn\b[^\n]*\bquick_tab_key\b[^\n]*does not exist/i.test(result.error.message)) {
    return { ...await read(false), supportsQuickTabScope: false };
  }
  return { ...result, supportsQuickTabScope: true };
}

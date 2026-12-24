// Pack pricing, the same rules as admin (apps/admin/src/lib/productValidation.ts)
// and the backend (backend/src/lib/customerPrice.ts, database customer_unit_price):
//
//   store price  what the store sets and is paid (blank = sells at MRP)
//   MRP          printed price; the customer never pays above it
//   our extra    Gloceries' rupee amount on top of the store price
//
//   final price = store price + our extra, capped at MRP, never below store price
//
// Pure, so the editor shows it live and the tests check it (pricing.test.ts).

export const MAX_MARKUP = 100_000; // product_variants_platform_markup_check

export const round2 = (n: number) => Math.round(n * 100) / 100;

export function customerUnitPrice(storePrice: number, markup: number | null | undefined, mrp: number | null | undefined): number {
  const withMarkup = round2(storePrice + Math.max(Number(markup ?? 0), 0));
  if (mrp == null || !(Number(mrp) > 0)) return withMarkup;
  return Math.max(storePrice, Math.min(withMarkup, Number(mrp)));
}

export interface PackPrice {
  storePrice: number; // what the store is paid
  finalPrice: number; // what the customer pays
  mrp: number | null; // struck through in the app only when above the final price
  kept: number; // what Gloceries keeps
  capped: boolean; // MRP cut our extra short
}

// null while the pack has no usable store price or MRP yet.
export function packPrice(price: number | null, mrp: number | null, markup: number | null): PackPrice | null {
  const storePrice = round2(price != null && price > 0 ? price : (mrp ?? 0));
  if (!(storePrice > 0)) return null;
  const finalPrice = customerUnitPrice(storePrice, markup, mrp);
  const kept = round2(finalPrice - storePrice);
  return { storePrice, finalPrice, mrp: mrp != null && mrp > 0 ? round2(mrp) : null, kept, capped: kept < round2(Math.max(markup ?? 0, 0)) };
}

// Form text -> number; blank or junk is null.
export function parseAmount(text: string): number | null {
  if (!text.trim()) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

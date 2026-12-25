// Pack pricing. The rule itself is customerUnitPrice in packages/shared/money,
// shared with admin and the backend (database: customer_unit_price):
//
//   store price  what the store sets and is paid (blank = sells at MRP)
//   MRP          printed price; the customer never pays above it
//   our extra    Gloceries' rupee amount on top of the store price
//
//   final price = store price + our extra, capped at MRP, never below store price
//
// Pure, so the editor shows it live and the tests check it (pricing.test.ts).

import { customerUnitPrice, round2 } from '../../../../packages/shared/money/index.js';

export const MAX_MARKUP = 100_000; // product_variants_platform_markup_check

export { customerUnitPrice, round2 };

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

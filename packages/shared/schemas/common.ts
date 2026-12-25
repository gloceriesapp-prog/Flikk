import { z } from 'zod';

export const id = z.guid();
/** A database timestamp, e.g. 2026-12-23T10:00:00+00:00. */
export const timestamp = z.iso.datetime({ offset: true });
/** Rupees, never negative. The API never sends paise. */
export const rupees = z.number().nonnegative();
export const cutSize = z.enum(['small', 'medium', 'large']);
export const serving = z.enum(['chilled', 'room_temperature']);
export const paymentMethod = z.enum(['cod', 'online']);
/** One cart line in a request. Prices are never sent as truth. */
export const cartItem = z.object({
  product_id: id,
  variant_id: id.nullable().optional(),
  quantity: z.number().int().min(1).max(999),
  /** What the app showed; the quote ignores it. */
  expected_unit_price: rupees.optional(),
  cut_size: cutSize.nullable().optional(),
  option_id: id.nullable().optional(),
  serving: serving.nullable().optional(),
});
export const cartItems = z.array(cartItem).min(1).max(100);
/** Whole rupees, 0 to 500. */
export const tip = z.number().int().min(0).max(500);
export const preorderRequest = z.object({ date: z.iso.date(), slot_id: id });

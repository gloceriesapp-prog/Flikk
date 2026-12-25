import { z } from 'zod';
import { cartItems, cutSize, id, rupees, serving, tip } from './common';
import { quoteWelcomeSchema } from './welcomeOffer';

/** POST /checkout/quote */
export const quoteRequestSchema = z.object({
  items: cartItems,
  promo_code: z.string().nullable().optional(),
  address_id: id.nullable().optional(),
  tip_amount: tip.optional(),
});
export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

/** POST /checkout/estimate (guest cart, no sign-in) */
export const estimateRequestSchema = z.object({
  items: cartItems,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type EstimateRequest = z.infer<typeof estimateRequestSchema>;

/** A priced line. */
export const quoteItemSchema = z.object({
  product_id: id,
  variant_id: id.nullable(),
  store_id: id,
  quantity: z.number().int().positive(),
  unit_price_at_order: rupees,
  unit_at_order: z.string(),
  variant_mrp_at_order: rupees,
  cut_size: cutSize.nullable(),
  option_id: id.nullable(),
  serving: serving.nullable(),
  /** This product reached its bulk quantity: the store confirms the order. */
  bulk: z.boolean(),
  /** Days of notice for a pre-order product; null = instant delivery. */
  preorder_lead_days: z.number().int().nonnegative().nullable(),
  morning_slot: z.boolean(),
  slot_delivery: z.enum(['none', 'optional', 'required']),
});
export type QuoteItem = z.infer<typeof quoteItemSchema>;

/** The bill, calculated by packages/shared/money calculateCheckoutBill. */
export const billSchema = z.strictObject({
  storeCount: z.number().int().nonnegative(),
  itemTotal: rupees,
  originalItemTotal: rupees,
  baseDeliveryFee: rupees,
  additionalShopFee: rupees,
  deliveryFee: rupees,
  /** Present only when a fee was waived: the price to strike through. */
  originalBaseDeliveryFee: rupees.optional(),
  originalHandlingFee: rupees.optional(),
  deliveryFeeShowFree: z.boolean(),
  handlingFeeShowFree: z.boolean(),
  deliveryDistanceKm: z.number().nonnegative().nullable(),
  handlingFee: rupees,
  discountAmount: rupees,
  /** Rider tip, already inside total. */
  tipAmount: tip,
  total: rupees,
});
export type Bill = z.infer<typeof billSchema>;

/** shortfall > 0: the server refuses the order until more is added. */
export const minimumOrderSchema = z.strictObject({ value: rupees, shortfall: rupees });
export type MinimumOrder = z.infer<typeof minimumOrderSchema>;

/** Minutes are counted from midnight, India time. */
export const deliverySlotSchema = z.object({ id, label: z.string(), starts_minute: z.number().int(), ends_minute: z.number().int() });
export type DeliverySlot = z.infer<typeof deliverySlotSchema>;

/** A guest estimate has no token, so it can never place an order. */
export const estimateSchema = z.strictObject({ items: z.array(quoteItemSchema), bill: billSchema, minimumOrder: minimumOrderSchema });
export type Estimate = z.infer<typeof estimateSchema>;

export const quoteSchema = z.object({
  ...estimateSchema.shape,
  /** Signed; sent back as quote_token to place the order. */
  token: z.string(),
  version: z.string(),
  /** Milliseconds since 1970. */
  expiresAt: z.number(),
  promoCodeId: id.nullable(),
  /** Absent while the welcome offer is switched off. */
  welcome: quoteWelcomeSchema.optional(),
  /** Slots a milk/bread/fish-only cart can be booked into; often empty. */
  morningSlots: z.array(deliverySlotSchema),
  /** Booked delivery: required or allowed for this cart; null = not offered. */
  schedule: z.object({ required: z.boolean(), leadDays: z.number().int(), oneShop: z.boolean(), slots: z.array(deliverySlotSchema) }).nullable(),
});
export type Quote = z.infer<typeof quoteSchema>;

/** POST /checkout/availability */
export const cartAvailabilitySchema = z.object({
  eligible: z.boolean(),
  /** Could be placed if booked into a later slot. */
  scheduledEligible: z.boolean(),
  issues: z.array(z.object({ code: z.string(), message: z.string() })),
  lines: z.array(z.object({
    product_id: id, variant_id: id.nullable(), option_id: id.nullable().optional(), cut_size: cutSize.nullable().optional(), serving: serving.nullable().optional(),
    quantity: z.number().int(), eligible: z.boolean(), status: z.string(), message: z.string().nullable(), availableQuantity: z.number().nullable(),
  })),
});
export type CartAvailability = z.infer<typeof cartAvailabilitySchema>;

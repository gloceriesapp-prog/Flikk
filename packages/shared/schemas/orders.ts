// Orders, trips (one checkout across several shops) and checkout attempts.
// Single orders and trips come back as whole database rows, so these schemas
// list the columns apps may rely on and allow others. Names and nullability
// are checked against ../types/db.ts in dbCheck.ts.
import { z } from 'zod';
import { cartItems, cutSize, id, paymentMethod, preorderRequest, rupees, serving, timestamp, tip } from './common';

export const orderStatusSchema = z.enum(['placed', 'packed', 'out_for_delivery', 'delivered', 'cancelled', 'failed']);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

const checkoutRequest = {
  attempt_id: z.uuidv4(),
  /** token of the quote the customer saw. */
  quote_token: z.string().max(2048),
  address_id: id,
  items: cartItems,
  promo_code: z.string().optional(),
  tip_amount: tip.optional(),
  payment_method: paymentMethod.optional(),
};
/** POST /orders */
export const createOrderRequestSchema = z.object({ ...checkoutRequest, store_id: id, preorder: preorderRequest.optional() });
export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>;
/** POST /trips: two or more shops, and never a pre-order. */
export const createTripRequestSchema = z.object(checkoutRequest);
export type CreateTripRequest = z.infer<typeof createTripRequestSchema>;

/** The orders columns every single-order response carries. */
export const orderRowSchema = z.object({
  id,
  order_number: z.string(),
  customer_id: id,
  store_id: id,
  trip_id: id.nullable(),
  rider_id: id.nullable(),
  status: orderStatusSchema,
  item_total: rupees,
  delivery_fee: rupees,
  handling_fee: rupees,
  discount_amount: rupees,
  tip_amount: rupees,
  total: rupees,
  promo_code_id: id.nullable(),
  payment_method: paymentMethod,
  payment_provider: z.string(),
  provider_payment_id: z.string().nullable(),
  cancel_reason: z.string().nullable(),
  refund_status: z.enum(['none', 'processing', 'completed', 'failed', 'manual_required']),
  provider_refund_id: z.string().nullable(),
  refunded_at: timestamp.nullable(),
  placed_at: timestamp,
  packed_at: timestamp.nullable(),
  picked_up_at: timestamp.nullable(),
  rider_arrived_at: timestamp.nullable(),
  delivered_at: timestamp.nullable(),
  estimated_delivery_minutes: z.number().nullable(),
  estimated_delivery_at: timestamp.nullable(),
  live_revision: z.number().int(),
  is_bulk: z.boolean(),
  /** Booked delivery window; null for quick delivery. */
  deliver_from: timestamp.nullable(),
  deliver_until: timestamp.nullable(),
  /** Set once the customer was told the order is late. */
  sla_prompted_at: timestamp.nullable(),
  complaint_reported_at: timestamp.nullable(),
  seller_snapshot: z.object({ name: z.string(), address: z.string().nullable().optional(), fssaiNumber: z.string().nullable().optional(), gstin: z.string().nullable().optional() }).nullable(),
});
export type OrderRow = z.infer<typeof orderRowSchema>;

/** POST /orders. A repeated attempt_id (200) has no avg_prep_minutes. */
export const orderCreatedSchema = z.object({ ...orderRowSchema.shape, avg_prep_minutes: z.number().nullable().optional() });
export type OrderCreated = z.infer<typeof orderCreatedSchema>;

export const orderItemRowSchema = z.object({
  id,
  product_id: id,
  variant_id: id.nullable(),
  quantity: z.number().int().positive(),
  unit_price_at_order: rupees,
  unit_at_order: z.string().nullable(),
  variant_mrp_at_order: rupees.nullable(),
  unit_mrp_at_order: rupees.nullable(),
  cut_size: cutSize.nullable(),
  option_id: id.nullable(),
  option_name_at_order: z.string().nullable(),
  serving: serving.nullable(),
});
export type OrderItemRow = z.infer<typeof orderItemRowSchema>;

const orderItem = z.object({ ...orderItemRowSchema.shape, products: z.object({ name: z.string(), image_url: z.string().nullable(), unit: z.string() }).nullable() });
const store = z.object({ name: z.string(), avg_prep_minutes: z.number().nullable() });
/** deliveries is this rider's real count of delivered orders. */
const rider = z.object({ name: z.string(), phone: z.string(), deliveries: z.number().int().nonnegative() });
export const deliveryAddressSchema = z.object({
  label: z.string(), line1: z.string(), landmark: z.string().nullable(), recipient_name: z.string(),
  recipient_phone: z.string().nullable(), map_address: z.string().nullable().optional(),
});
export type DeliveryAddress = z.infer<typeof deliveryAddressSchema>;

const tripLeg = z.object({ ...orderRowSchema.shape, order_items: z.array(orderItem), stores: store.nullable(), riders: rider.nullable() });
/** GET /orders/:id */
export const orderDetailSchema = z.object({ ...tripLeg.shape, addresses: deliveryAddressSchema.nullable() });
export type OrderDetail = z.infer<typeof orderDetailSchema>;

/** One row of GET /orders (backend HISTORY_SELECT). Much smaller than OrderDetail. */
export const orderListItemSchema = z.strictObject({
  ...orderRowSchema.pick({
    id: true, order_number: true, store_id: true, status: true, total: true, placed_at: true, packed_at: true, picked_up_at: true, delivered_at: true, trip_id: true,
    estimated_delivery_minutes: true, estimated_delivery_at: true, live_revision: true, is_bulk: true, deliver_from: true, deliver_until: true,
  }).shape,
  order_items: z.array(z.strictObject({
    ...orderItemRowSchema.pick({ product_id: true, quantity: true, unit_price_at_order: true, unit_at_order: true, cut_size: true, option_name_at_order: true, serving: true }).shape,
    product_name_at_order: z.string().nullable(), product_image_at_order: z.string().nullable(),
    products: z.object({ name: z.string(), image_url: z.string().nullable() }).nullable(),
  })),
  stores: store.nullable(),
  /** Set when this shop's meat or fish was removed from a multi-shop order. */
  leg_declined_at: timestamp.nullable(),
  /** The combined charge when this order is one shop of a trip. */
  trips: z.object({ total: rupees, delivery_fee: rupees, removed_amount: rupees }).nullable(),
});
export type OrderListItem = z.infer<typeof orderListItemSchema>;

/** POST /trips */
export const tripRowSchema = z.object({
  id,
  customer_id: id,
  address_id: id,
  status: z.enum(['placed', 'delivered', 'cancelled', 'failed']),
  item_total: rupees,
  delivery_fee: rupees,
  handling_fee: rupees,
  discount_amount: rupees,
  tip_amount: rupees,
  total: rupees,
  promo_code_id: id.nullable(),
  payment_provider: z.string(),
  provider_payment_id: z.string().nullable(),
  estimated_delivery_minutes: z.number().nullable(),
  estimated_delivery_at: timestamp.nullable(),
  live_revision: z.number().int(),
  created_at: timestamp,
});
export type TripRow = z.infer<typeof tripRowSchema>;

export const tripRefundSchema = z.strictObject({
  status: z.enum(['queued', 'processing', 'completed', 'failed', 'manual_required']), amount: rupees, refunded_amount: rupees,
});
export type TripRefund = z.infer<typeof tripRefundSchema>;

/** POST /trips/:id/cancel */
export const tripCancellationSchema = z.strictObject({
  outcome: z.enum(['cancelled', 'blocked']),
  shops: z.array(z.object({ order_id: id, store_name: z.string(), status: orderStatusSchema, outcome: z.enum(['cancelled', 'blocked', 'not_cancelled']), refund_status: z.string().optional() })),
  refund: tripRefundSchema.nullable(),
});
export type TripCancellation = z.infer<typeof tripCancellationSchema>;

/** GET /trips/:id: one bill, one order per shop. */
export const tripDetailSchema = z.object({
  ...tripRowSchema.shape,
  addresses: deliveryAddressSchema.nullable(),
  orders: z.array(tripLeg),
  cancellation_refund: tripRefundSchema.nullable(),
});
export type TripDetail = z.infer<typeof tripDetailSchema>;

/** GET /checkout/attempts/:id (null when unknown). result is the created row. */
export const checkoutAttemptSchema = z.strictObject({
  fingerprint: z.string(),
  kind: z.enum(['order', 'trip']),
  result: z.union([orderRowSchema, tripRowSchema]).nullable(),
  abandoned: z.boolean(),
}).nullable();
export type CheckoutAttempt = z.infer<typeof checkoutAttemptSchema>;
/** POST /checkout/attempts/:id/close. result: the order, when one was already placed. */
export const attemptClosedSchema = z.strictObject({ kind: z.enum(['order', 'trip']), result: z.union([orderRowSchema, tripRowSchema]).nullable() });
export type AttemptClosed = z.infer<typeof attemptClosedSchema>;
/** POST /checkout/attempt-id */
export const attemptIdSchema = z.strictObject({ id: z.uuidv4() });
export type AttemptId = z.infer<typeof attemptIdSchema>;

import type { CutSize, Serving } from '../store/cartIdentity';
import { invalidatePurchaseHistory } from '../features/purchases/invalidateHistory';
// Maps to POST /orders, GET /orders, GET /orders/:id (backend/src/routes/
// orders.ts) — order creation (called from CheckoutScreen) and the real
// order history/live-status reads backing the Purchase tab and
// TrackOrderScreen. Row shapes mirror exactly what those routes actually
// select (order_items joined with products for name/image, stores for
// name) — no field here is invented.

import { ApiError, apiRequest } from './client';
import { mapApiProduct, type ApiProduct } from './products';
import type { Product } from '../screens/home/products/types';
import type { OrderStatus } from '../screens/track-order/data';

export interface CreateOrderItem {
  product_id: string;
  variant_id?: string | null;
  expected_unit_price?: number;
  quantity: number;
  cut_size?: CutSize;
  option_id?: string;
  serving?: Serving;
}

export interface CreateOrderInput {
  attempt_id: string;
  quote_token: string;
  store_id: string;
  // Real addresses.id now — CheckoutScreen always has one of these once a
  // customer has a saved address (api/addresses.ts), which the real
  // address-book flow guarantees before Pay is ever enabled. The backend
  // still accepts an inline `address` object as a fallback (orders.ts's
  // own note), but the customer app itself no longer sends one.
  address_id: string;
  items: CreateOrderItem[];
  // Cart-level coupon (api/promos.ts) — re-validated server-side, never
  // trusted from the client's own earlier POST /promos/validate call.
  promo_code?: string;
  // Rider tip in whole rupees (0-500), inside the quoted total.
  tip_amount?: number;
  // Pre-order carts only: delivery day (India date) + slot (store/preorder.ts).
  preorder?: { date: string; slot_id: string };
  // 'cod' | 'online' — CheckoutScreen.tsx already knows which by the time
  // it calls this (a payment method must be selected before Pay is
  // reachable at all). Lets backend/src/jobs/expireUnpaidOrders.ts tell a
  // real Cash-on-Delivery order apart from an abandoned online-payment
  // attempt — both otherwise look identical (provider_payment_id null
  // either way).
  payment_method?: 'cod' | 'online';
}

export interface ApiOrderItem {
  id: string;
  product_id: string;
  quantity: number;
  unit_price_at_order: number;
  variant_id?: string | null;
  unit_at_order?: string | null;
  cut_size?: CutSize | null;
  option_name_at_order?: string | null;
  option_id?: string | null;
  serving?: Serving | null;
  variant_mrp_at_order?: number | null;
  // Checkout snapshot; absent/null for orders created before migration 060.
  unit_mrp_at_order?: number | null;
  products: { name: string; image_url: string | null; unit: string } | null;
}

export interface OrderDeliveryAddress {
  label: string;
  line1: string;
  landmark: string | null;
  recipient_name: string;
  recipient_phone: string | null;
  map_address?: string | null;
}

export interface WelcomeReward { step: number; type: 'flat_off' | 'free_delivery' | 'gift'; giftItem: string | null; amount: number }

export interface ApiOrder {
  seller_snapshot?: { name: string; address?: string | null; fssaiNumber?: string | null; gstin?: string | null } | null;
  live_revision?: number;
  rider_id?: string | null;
  estimated_delivery_minutes?: number | null;
  estimated_delivery_at?: string | null;
  // Pre-orders: the chosen delivery window (null for quick delivery).
  deliver_from?: string | null;
  deliver_until?: string | null;
  id: string;
  order_number: string;
  // Set when this shop's meat or fish was removed from a multi-shop order.
  leg_declined_at?: string | null;
  // Meat or fish orders: the ready time the shop gave when it accepted.
  has_meat?: boolean;
  preparation_deadline_at?: string | null;
  // Detail endpoints return the address linked to this order, rather
  // than whichever address the customer currently has selected.
  addresses?: OrderDeliveryAddress | null;
  store_id: string;
  // 'failed' is a terminal post-pickup delivery failure (backend
  // orderStateMachine.ts, same status apps/rider's BackendOrderStatus knows)
  // — not a stage on the linear timeline, so it's unioned here alongside
  // 'cancelled' rather than added to OrderStatus/ORDER_STAGES.
  status: OrderStatus | 'cancelled' | 'failed';
  item_total: number;
  delivery_fee: number;
  handling_fee?: number;
  // Newer servers no longer send it to customers.
  commission_amount?: number;
  total: number;
  // Real orders.discount_amount/promo_code_id (migrations/019_promo_codes.sql)
  // — 0/null on the overwhelmingly common no-code order.
  discount_amount: number;
  promo_code_id: string | null;
  // The welcome step this order used (backend orders.welcome_reward).
  welcome_reward?: WelcomeReward | null;
  provider_payment_id: string | null;
  payment_provider?: string;
  // Real orders.payment_method (migration 034) — 'cod' for every order
  // created before this column existed (its own default).
  payment_method: 'cod' | 'online';
  // Real cancellation/refund state (backend/migrations/013_order_cancel_
  // reason.sql, 033_order_refunds.sql) — cancel_reason is whatever the
  // canceller (customer/store owner/rider) actually picked/typed;
  // refund_status is always meaningful, never a separate null-check
  // ('none' covers both "not cancelled" and "cancelled COD order, nothing
  // was ever charged" — see that migration's own note). provider_refund_id/
  // refunded_at are only set once a real online-payment refund exists.
  cancel_reason: string | null;
  // manual_required: the provider refund can't be automated (e.g. legacy
  // legacy provider payments) and our team is processing it by hand.
  refund_status: 'none' | 'processing' | 'completed' | 'failed' | 'manual_required';
  provider_refund_id: string | null;
  refunded_at: string | null;
  placed_at: string;
  packed_at: string | null;
  picked_up_at: string | null;
  // Set once the delivery SLA told the customer it is running late
  // (migration 20261213090000); absent before that migration.
  sla_prompted_at?: string | null;
  rider_arrived_at?: string | null;
  delivered_at: string | null;
  // Set by an admin when the customer complained about this order
  // (migration 20261127090000); absent until that migration is applied.
  complaint_reported_at?: string | null;
  order_items: ApiOrderItem[];
  stores: { name: string; avg_prep_minutes: number | null } | null;
  // Only on GET /orders/:id (its own second lookup, no direct orders->
  // riders FK to auto-embed) — absent on GET /orders's list response, and
  // null on the single-order response until a rider is actually assigned,
  // never a placeholder name/phone.
  // deliveries is a real count (backend's own note: every order this
  // rider has ever actually delivered) — not a per-rider column that
  // exists on `riders`, computed fresh on each fetch.
  riders?: { name: string; phone: string; deliveries: number } | null;
  // Only present on POST /orders's own response (backend's own note there)
  // — a redundant top-level copy of stores.avg_prep_minutes, since
  // CheckoutScreen needs it the instant an order is created and hasn't
  // fetched the stores join at all. Absent (undefined) on GET /orders and
  // GET /orders/:id, which use stores.avg_prep_minutes instead.
  avg_prep_minutes?: number | null;
  // Real orders.trip_id (migrations/014_trips.sql) — null for a plain
  // single-store order, shared by every real per-store order row born
  // from the same multi-store checkout. PurchaseScreen groups GET /orders'
  // own flat list by this so one trip shows as one order card, not N.
  trip_id: string | null;
  // Only present on GET /orders' list response (that route's own trips(
  // total, delivery_fee) join) — absent (undefined) on GET /orders/:id,
  // which doesn't need it (TrackOrderScreen's isTrip branch fetches the
  // trip separately via fetchTrip instead). Non-null alongside a real
  // trip_id — the trip's own real combined total/delivery_fee. Each leg's
  // own `total` above is deliberately just its item_total with
  // delivery_fee 0 (backend's own note on why), so this is the one real
  // source for what a multi-store trip actually charged in total.
  trips?: { total: number; delivery_fee: number; removed_amount?: number | string } | null;
}

export async function createOrder(input: CreateOrderInput): Promise<ApiOrder> {
  const result = await apiRequest<ApiOrder>('/orders', { method: 'POST', body: input });
  invalidatePurchaseHistory();
  return result;
}

export function fetchMyOrders(): Promise<ApiOrder[]> {
  return apiRequest('/orders');
}

export function fetchOrder(orderId: string): Promise<ApiOrder> {
  return apiRequest(`/orders/${orderId}`);
}

// PATCH /orders/:id/status { status: 'cancelled', reason } — same real
// state-machine endpoint apps/rider's own CancelOrderModal already calls,
// now also reachable by the customer who placed the order
// (orderStateMachine.ts's own TRANSITION_OWNER.cancelled note on why).
// The backend rejects this outright once the order has moved past
// 'packed' (rider has picked it up) — see that file's own
// isValidTransition, not re-checked here so the two can never disagree.
// "Cancel & refund" after the late-order message: same guarded cancel as the
// delivery SLA (reason customer_cancel_delay), only before pickup.
export async function cancelDelayedOrder(orderId: string): Promise<{ cancelled: string[] }> {
  const result = await apiRequest<{ cancelled: string[] }>(`/orders/${orderId}/cancel-delayed`, { method: 'POST' });
  invalidatePurchaseHistory();
  return result;
}

export async function cancelOrder(orderId: string, reason: string): Promise<ApiOrder> {
  const result = await apiRequest<ApiOrder>(`/orders/${orderId}/status`, { method: 'PATCH', body: { status: 'cancelled', reason } });
  invalidatePurchaseHistory();
  return result;
}

// GET /orders/buy-it-again — real repeat-purchase products (every product
// this customer has actually had delivered before, ranked by how many
// separate delivered orders included it — see that route's own note).
// Row shape is the exact same ApiProduct every other product feed already
// returns (routes/stores.ts's PRODUCT_WITH_VARIANTS_SELECT, reused
// server-side), so mapApiProduct handles it identically — no second
// mapping function for this one feed.
export async function fetchBuyItAgain(): Promise<Product[]> {
  const rows = await apiRequest<ApiProduct[]>('/orders/buy-it-again');
  return rows.map(mapApiProduct);
}

// GET /orders/reorder-items — the Re-order tab: live products from recent
// placed orders (delivered, on the way and scheduled), newest first. Until
// the backend ships, fall back to Buy It Again (delivered orders only).
// An older server routes the path to GET /orders/:id, which answers
// TRACKING_UNAVAILABLE (not a uuid) or 404.
// days: only orders placed in the last N days (Buy again tab); omitted, all
// recent orders (Reorder items on a delivered order).
export async function fetchReorderItems(days?: number): Promise<Product[]> {
  try {
    return (await apiRequest<ApiProduct[]>(`/orders/reorder-items${days ? `?days=${days}` : ''}`)).map(mapApiProduct);
  } catch (error) {
    // Older servers without this endpoint: repeat buys, which carry no dates,
    // so a time-limited list stays empty rather than showing old items.
    if (error instanceof ApiError && (error.status === 404 || error.code === 'TRACKING_UNAVAILABLE')) return days ? [] : fetchBuyItAgain();
    throw error;
  }
}

export interface OrderHistoryPage { items: ApiOrder[]; nextCursor: string | null }
export function fetchOrderHistory(params: URLSearchParams, cursor?: string): Promise<OrderHistoryPage> {
  const query = new URLSearchParams(params);
  query.set('limit', '20');
  if (cursor) query.set('cursor', cursor);
  return apiRequest(`/orders/history?${query}`);
}

export type OrderHistoryStatus = Pick<ApiOrder, 'id' | 'status' | 'placed_at' | 'packed_at' | 'picked_up_at' | 'delivered_at' | 'estimated_delivery_minutes' | 'estimated_delivery_at' | 'live_revision'>;
export async function fetchOrderHistoryStatuses(ids: string[]): Promise<OrderHistoryStatus[]> {
  const rows: OrderHistoryStatus[] = [];
  for (let offset = 0; offset < ids.length; offset += 100)
    rows.push(...await apiRequest<OrderHistoryStatus[]>(`/orders/history-status?ids=${ids.slice(offset, offset + 100).join(',')}`));
  return rows;
}

// GET /orders rows use the same shape as one order here.
export type ApiOrderListItem = ApiOrder;

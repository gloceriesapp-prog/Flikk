import type { ApiOrder, ApiOrderItem, OrderDeliveryAddress, WelcomeReward } from '../../api/orders';
import type { ApiTrip } from '../../api/trips';
import { mapOrderGroup, type PurchaseOrder } from '../purchase/data';
import { calculateOrderBill } from './utils/calculateOrderBill';

export interface SummaryItem extends ApiOrderItem {
  storeName: string;
}

export interface OrderSummary {
  sellers?: { orderNumber: string; name: string; address?: string | null; fssaiNumber?: string | null; gstin?: string | null; historical: boolean }[];
  refunds?: { targetId: string; kind: 'order' | 'trip'; status: string; providerRefundId?: string | null }[];
  arrival: PurchaseOrder;
  items: SummaryItem[];
  address: OrderDeliveryAddress | null;
  orderNumbers: string[];
  placedAt: string;
  paymentLabel: string;
  totalMrp: number | null;
  productDiscount: number | null;
  ourPrice: number;
  itemTotal: number;
  deliveryFee: number;
  handlingFee: number;
  tipAmount: number;
  discount: number;
  // The welcome step this order used, e.g. a free gift (a ₹0 line).
  welcome: WelcomeReward | null;
  total: number;
}

// Historical charges come from the order/trip, never today's catalogue
// prices. Trip-level fees/discounts are counted once for the whole bill.
export function buildOrderSummary(order?: ApiOrder, trip?: ApiTrip): OrderSummary | null {
  const legs = trip ? trip.orders ?? [] : order ? [order] : [];
  if (!legs.length) return null;
  const first = legs[0];
  const payment = trip ?? first;
  // A removed shop's items were never delivered or charged.
  const kept = legs.filter((leg) => !leg.leg_declined_at);
  const removed = Number(trip?.removed_amount ?? 0);
  // A discount larger than what is still coming was not all given.
  const unused = Math.max(0, legs.filter((leg) => leg.leg_declined_at).reduce((sum, leg) => sum + Number(leg.total), 0) - removed);
  const bill = trip && removed > 0
    ? { ...trip, item_total: kept.reduce((sum, leg) => sum + Number(leg.item_total), 0),
      discount_amount: Number(trip.discount_amount ?? 0) - unused, total: Number(trip.total) - removed }
    : payment;
  const items = kept.flatMap((leg) => leg.order_items.map((item) => ({ ...item, storeName: leg.stores?.name ?? 'Store' })));
  return {
    refunds: trip?.cancellation_refund ? [{ targetId: trip.id, kind: 'trip', status: trip.cancellation_refund.status, providerRefundId: legs.find(leg => leg.provider_refund_id)?.provider_refund_id ?? null }]
      : legs.filter(leg => leg.refund_status && leg.refund_status !== 'none').map(leg => ({ targetId: leg.id, kind: 'order', status: leg.refund_status, providerRefundId: leg.provider_refund_id })),
    sellers: kept.map(leg => ({ orderNumber: leg.order_number, name: leg.seller_snapshot?.name || leg.stores?.name || 'Seller',
      address: leg.seller_snapshot?.address, fssaiNumber: leg.seller_snapshot?.fssaiNumber, gstin: leg.seller_snapshot?.gstin,
      historical: !!leg.seller_snapshot })),
    arrival: mapOrderGroup(legs),
    items,
    address: (trip ? trip.addresses : first.addresses) ?? null,
    orderNumbers: legs.map((leg) => leg.order_number),
    placedAt: trip?.created_at ?? first.placed_at,
    paymentLabel: first.payment_method === 'cod' ? 'Cash on delivery'
      : payment.provider_payment_id ? 'Paid online' : 'Online payment pending',
    welcome: payment.welcome_reward ?? null,
    ...calculateOrderBill(items, bill),
  };
}

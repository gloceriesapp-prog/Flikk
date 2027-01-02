import type { ApiOrder, ApiOrderItem, OrderDeliveryAddress } from '../../api/orders';
import type { ApiTrip } from '../../api/trips';
import { mapOrderGroup, type PurchaseOrder } from '../purchase/data';
import { calculateOrderBill } from './utils/calculateOrderBill';

export interface SummaryItem extends ApiOrderItem {
  storeName: string;
}

export interface OrderSummary {
  sellers?: { orderNumber: string; name: string; address?: string | null; fssaiNumber?: string | null; gstin?: string | null; historical: boolean }[];
  refunds?: { targetId: string; kind: 'order' | 'trip'; status: string; amount?: number; providerRefundId?: string | null }[];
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
  total: number;
}

// Historical charges come from the order/trip, never today's catalogue
// prices. Trip-level fees/discounts are counted once for the whole bill.
export function buildOrderSummary(order?: ApiOrder, trip?: ApiTrip): OrderSummary | null {
  const legs = trip ? trip.orders ?? [] : order ? [order] : [];
  if (!legs.length) return null;
  const first = legs[0];
  const payment = trip ?? first;
  const items = legs.flatMap((leg) => leg.order_items.map((item) => ({ ...item, storeName: leg.stores?.name ?? 'Store' })));
  return {
    refunds: payment.item_refund && !trip?.cancellation_refund && first.refund_status === 'none'
      ? [{ targetId: trip?.id ?? first.id, kind: trip ? 'trip' : 'order', status: payment.item_refund.status, amount: payment.item_refund.amount }]
      : trip?.cancellation_refund ? [{ targetId: trip.id, kind: 'trip', status: trip.cancellation_refund.status, providerRefundId: first.provider_refund_id }]
      : legs.filter(leg => leg.refund_status && leg.refund_status !== 'none').map(leg => ({ targetId: leg.id, kind: 'order', status: leg.refund_status, providerRefundId: leg.provider_refund_id })),
    sellers: legs.map(leg => ({ orderNumber: leg.order_number, name: leg.seller_snapshot?.name || leg.stores?.name || 'Seller',
      address: leg.seller_snapshot?.address, fssaiNumber: leg.seller_snapshot?.fssaiNumber, gstin: leg.seller_snapshot?.gstin,
      historical: !!leg.seller_snapshot })),
    arrival: mapOrderGroup(legs),
    items,
    address: (trip ? trip.addresses : first.addresses) ?? null,
    orderNumbers: legs.map((leg) => leg.order_number),
    placedAt: trip?.created_at ?? first.placed_at,
    paymentLabel: first.payment_method === 'cod' ? 'Cash on delivery'
      : payment.provider_payment_id ? 'Paid online' : 'Online payment pending',
    ...calculateOrderBill(items, payment),
  };
}

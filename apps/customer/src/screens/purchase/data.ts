// Real order history for the Purchase tab — mapped from ApiOrderListItem
// (api/orders.ts, GET /orders) into this screen's own display shape.
// PurchaseOrder.id is the real order_number ("GLO-6691-1885") for a
// single-store order, or a trip-derived label for a multi-store one, shown
// to the customer; orderId is the real UUID PK (or trip_id for a trip),
// used only for navigation (TrackOrder's own route param).
//
// One card per trip, not one per store leg — mapOrderGroup takes every
// real per-store order row sharing a trip_id (utils/tripLegs.ts's own
// groupOrdersByTrip, same grouping PurchaseScreen calls before mapping)
// and combines them: items are the real union of every leg's own
// order_items, status/ETA come from whichever leg is genuinely furthest
// behind (representativeLeg — the real bottleneck, not a guess), and the
// total is the trip's own real combined total (GET /orders' own
// trips(total, delivery_fee) join) rather than summing each leg's own
// total, which is deliberately just item_total with delivery_fee 0 per
// leg (backend's own note on why that split exists).

import { PLACEHOLDER_IMAGE_URI } from '../../theme/placeholderImage';
import { formatDeliveryWindow } from '../../store/preorder';
import { joinStoreNames, representativeLeg } from '../../utils/tripLegs';
import type { ApiOrderListItem } from '../../api/orders';

export interface OrderItemSummary {
  productId: string;
  name: string;
  imageUri: string;
  quantity: number;
  // Real order_items.unit_price_at_order — the price actually paid, not a
  // live re-lookup (CLAUDE.md: never derive an order's total from current
  // product prices).
  price: number;
}

export interface PurchaseOrder {
  id: string; // display order_number (or a trip-derived label)
  orderId: string; // real UUID — TrackOrder navigation target (trip_id for a trip)
  isTrip: boolean;
  status: 'placed' | 'packed' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'failed';
  storeId: string;
  storeName: string;
  items: OrderItemSummary[];
  statusLabel: string;
  etaLabel: string;
  placedAtLabel: string;
  total: number;
  // Placement timestamp plus the immutable admin estimate recorded for this order.
  placedAtIso: string;
  deliveredAtIso?: string | null;
  avgPrepMinutes: number | null;
  estimatedDeliveryMinutes?: number | null;
  estimatedDeliveryAt?: string | null;
  // Pre-orders: "Sat 7 Nov, 7:00 – 9:00 AM" (store/preorder.ts).
  preorderWindow?: string;
}

const STATUS_LABEL: Record<PurchaseOrder['status'], string> = {
  placed: 'Order Placed',
  packed: 'Packed',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  failed: 'Delivery Failed',
};

function formatRelativeDateTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const time = date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) return `Today, ${time}`;
  if (isYesterday) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`;
}

export function mapOrderGroup(group: ApiOrderListItem[]): PurchaseOrder {
  const isTrip = Boolean(group[0]?.trip_id);
  // A removed meat shop's items are not part of the order any more.
  const kept = group.filter((order) => !order.leg_declined_at);
  const leg = representativeLeg(group);
  const status = leg.status;
  const isTerminal = status === 'delivered' || status === 'cancelled' || status === 'failed';
  const timestamp = leg.delivered_at ?? leg.picked_up_at ?? leg.packed_at ?? leg.placed_at;
  // A delivered multi-store trip finishes at its latest real delivery.
  // Missing delivery timestamps must not become invented completion times.
  const deliveryTimes = group.filter((order) => order.status === 'delivered').map((order) => ({
    iso: order.delivered_at,
    time: Date.parse(order.delivered_at ?? ''),
  }));
  const deliveredAtIso = status === 'delivered' && deliveryTimes.length > 0 && deliveryTimes.every((entry) => Number.isFinite(entry.time))
    ? deliveryTimes.reduce((latest, entry) => entry.time > latest.time ? entry : latest).iso
    : null;

  return {
    id: isTrip ? `TRIP-${leg.trip_id!.slice(0, 6).toUpperCase()}` : leg.order_number,
    orderId: isTrip ? leg.trip_id! : leg.id,
    isTrip,
    status,
    storeId: leg.store_id,
    storeName: isTrip ? joinStoreNames(kept.map((o) => o.stores?.name ?? 'Store')) : leg.stores?.name ?? 'Store',
    items: kept.flatMap((order) =>
      order.order_items.map((item) => ({
        productId: item.product_id,
        name: item.products?.name ?? 'Item',
        imageUri: item.products?.image_url ?? PLACEHOLDER_IMAGE_URI,
        quantity: item.quantity,
        price: item.unit_price_at_order,
      })),
    ),
    statusLabel: STATUS_LABEL[status],
    etaLabel: isTerminal ? `${STATUS_LABEL[status]} at ${formatRelativeDateTime(timestamp)}` : 'Your order is on its way',
    // PastOrderCard shows this next to statusLabel ("Delivered · <label>") —
    // the terminal-status timestamp (delivered/cancelled), not when the
    // order was placed, same as every real delivery app's own history list.
    placedAtLabel: formatRelativeDateTime(timestamp),
    total: isTrip ? (leg.trips?.total != null ? Number(leg.trips.total) - Number(leg.trips.removed_amount ?? 0)
      : group.reduce((sum, order) => sum + order.total, 0)) : leg.total,
    placedAtIso: leg.placed_at,
    deliveredAtIso,
    estimatedDeliveryMinutes: leg.estimated_delivery_minutes,
    estimatedDeliveryAt: leg.estimated_delivery_at,
    preorderWindow: leg.deliver_from && leg.deliver_until ? formatDeliveryWindow(leg.deliver_from, leg.deliver_until) : undefined,
    avgPrepMinutes: leg.stores?.avg_prep_minutes ?? null,
  };
}

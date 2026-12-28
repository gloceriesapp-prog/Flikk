// Real GET /rider/assignments + PATCH /orders/:id/status — this app's only
// order source. toRiderOrder below is the one place backend truth gets
// translated into the RiderOrder shape every screen already renders, so
// screens themselves never needed to change.

import { distanceKm } from '../utils/geo';
import type { OrderItemLine, RiderOrder } from '../data/mockOrders';
import { readyAtOf } from '../utils/storePacking';

// Payout comes from the backend (rider_payout, backend/src/lib/
// riderDeliveryMoney.ts): what this order — or, on a trip leg, the whole
// trip — pays the rider under the admin pay settings, or the earning already
// recorded once delivered. rider_payout includes the customer's tip
// (rider_tip); RiderOrder keeps them apart (payout + tip), as every screen
// shows the tip as its own line. No surge exists, so surge stays 0.

type BackendOrderStatus = 'placed' | 'packed' | 'out_for_delivery' | 'delivered' | 'cancelled' | 'failed';

interface RawOrderItem {
  quantity: number;
  unit_at_order?: string | null;
  products: { name: string; unit: string; image_url?: string | null } | null;
}

interface RawAssignment {
  has_meat?: boolean;
  id: string;
  order_number: string;
  status: BackendOrderStatus;
  rider_arrived_at?: string | null;
  // When the store expects to finish packing (absent on an older backend).
  preparation_deadline_at?: string | null;
  placed_at: string;
  delivered_at: string | null;
  cancel_reason: string | null;
  // Real orders.trip_id (backend/migrations/014_trips.sql) — null for the
  // common single-store order, set when this is one leg of a multi-store
  // checkout. RiderOrder's own note explains what this drives.
  trip_id: string | null;
  order_items: RawOrderItem[];
  // Welcome-offer reward on this order; a gift is packed by this shop.
  welcome_reward?: { type: string; giftItem: string | null } | null;
  stores: { name: string; phone: string | null; lat: number | null; lng: number | null; manual_address: string | null; address_line: string | null; zones: { name: string } | null } | null;
  users: { name: string | null; phone: string | null } | null;
  // The address frozen at checkout (backend lib/orderDropAddress.ts): the
  // customer's exact pin, typed house details and the pin's map address.
  addresses: { line1: string; landmark: string | null; latitude: number | null; longitude: number | null; delivery_instructions: string | null; map_address?: string | null } | null;
  // Backend-derived (lib/riderDeliveryMoney.ts): how the customer pays and,
  // for cash on delivery, how much to collect for the whole order/trip.
  payment_method: 'cod' | 'online';
  cash_to_collect: number;
  rider_payout: number;
  rider_payout_base: number;
  rider_payout_extra_stop: number;
  // Tip inside rider_payout, and the road km the pay was priced on (absent
  // from an older backend).
  rider_tip?: number;
  road_km?: number | null;
}

// client (and its auth-store → RN chain) is imported lazily so this module's
// pure mapping (toRiderOrder) can be unit-tested under plain node/tsx without
// dragging in react-native. Metro caches the module — no per-call cost.
export async function fetchAssignments(): Promise<RawAssignment[]> {
  const { apiRequest } = await import('./client');
  const result: RawAssignment[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: RawAssignment[]; nextCursor: string | null } = await apiRequest(`/rider/assignments?view=sync&page=1&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    result.push(...page.items); cursor = page.nextCursor;
  } while (cursor);
  return result;
}

export async function updateOrderStatus(orderId: string, status: BackendOrderStatus, reason?: string): Promise<void> {
  const { apiRequest } = await import('./client');
  return apiRequest(`/orders/${orderId}/status`, { method: 'PATCH', body: { status, reason } });
}

export async function markOrderArrived(orderId: string): Promise<void> {
  const { apiRequest } = await import('./client');
  await apiRequest(`/rider/orders/${orderId}/arrival`, { method: 'POST' });
}

// 'placed' reaches this app when the rider took the order while the store
// was still packing (riders are offered it once the store accepts, backend
// migration 20261026090000): it is 'assigned' like a packed order, flagged
// packing so pickup waits for the store. The arrival timestamp splits
// out_for_delivery into driving and waiting for delivery proof.
function toLocalStatus(status: BackendOrderStatus, arrivedAt?: string | null): RiderOrder['status'] | null {
  switch (status) {
    case 'placed':
    case 'packed':
      return 'assigned';
    case 'out_for_delivery':
      return arrivedAt ? 'arrived_at_customer' : 'picked_up';
    case 'delivered':
      return 'delivered';
    case 'cancelled':
      return 'cancelled';
    // A failed (post-pickup) order is terminal and paid server-side — it has
    // no place in the rider's ACTIVE list, so drop it here (returns null). The
    // rider app has no separate "failed" list surface yet; see failOrder in
    // useRiderOrdersStore.ts (optimistic removal on the action itself).
    case 'failed':
      return null;
    default:
      return null;
  }
}

// Typed house details first, then the pin's map address unless it repeats them.
export function dropAddressText(address: RawAssignment['addresses']): string {
  const typed = address?.line1?.trim() ?? '';
  const map = address?.map_address?.trim() ?? '';
  return !map || typed.toLowerCase().includes(map.toLowerCase()) ? typed : typed ? `${typed} · ${map}` : map;
}

export function toRiderOrder(row: RawAssignment): RiderOrder | null {
  const status = toLocalStatus(row.status, row.rider_arrived_at);
  if (!status) return null;

  const items: OrderItemLine[] = row.order_items.map((oi) => ({
    name: oi.products?.name ?? 'Item',
    quantity: oi.quantity,
    unit: oi.unit_at_order ?? oi.products?.unit ?? undefined,
    imageUrl: oi.products?.image_url ?? undefined,
  }));
  if (row.welcome_reward?.type === 'gift') items.push({ name: row.welcome_reward.giftItem ?? 'Gift', quantity: 1, unit: 'Free gift from Gloceries · ₹0' });
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  // Trip legs all share the one trip-level payout (same value on every
  // leg's card, not multiplied per leg) — MultiStopJobCard's own note on
  // why it doesn't sum this across legs.
  const tip = Number(row.rider_tip) || 0;
  const payout = Math.round(((Number(row.rider_payout) || 0) - tip) * 100) / 100;

  const storeCoords =
    row.stores?.lat != null && row.stores?.lng != null ? { latitude: row.stores.lat, longitude: row.stores.lng } : null;
  const customerCoords =
    row.addresses?.latitude != null && row.addresses?.longitude != null
      ? { latitude: row.addresses.latitude, longitude: row.addresses.longitude }
      : null;

  return {
    id: row.id,
    // orders.order_number (GLO-XXXX-XXXX), generated by the database and
    // shown identically in the customer, partner and admin apps.
    orderNumber: row.order_number,
    storeName: row.stores?.name ?? 'Store',
    // Real fixed store address the owner typed at onboarding
    // (stores.manual_address, e.g. "Near Bus Stand, opp. Xyz") — falls back
    // to the reverse-geocoded pin address, then the zone name. NOT a live
    // location: a shopfront is static, geocoded once at approval.
    storeAddress: row.stores?.manual_address || row.stores?.address_line || row.stores?.zones?.name || '',
    storePhone: row.stores?.phone ?? undefined,
    // Unused by any current screen (grep confirms) — falls back to the
    // real customer location rather than 0,0 so it's at least "somewhere
    // in the right zone" if a future screen ever renders it.
    storeCoords: storeCoords ?? customerCoords ?? { latitude: 0, longitude: 0 },
    customerName: row.users?.name ?? 'Customer',
    // Address text (line1) is display context for the rider; landmark and
    // deliveryNote are kept SEPARATE (drop-nav renders each in its own row)
    // rather than joined into one string. The drop MAP still routes by
    // customerCoords (the live pin) only — this text never drives routing.
    customerAddress: dropAddressText(row.addresses),
    landmark: row.addresses?.landmark ?? undefined,
    deliveryNote: row.addresses?.delivery_instructions ?? undefined,
    customerCoords: customerCoords ?? { latitude: 0, longitude: 0 },
    customerPhone: row.users?.phone ?? '',
    itemCount,
    items,
    payout,
    baseFare: Number(row.rider_payout_base) || 0,
    extraStopFare: Number(row.rider_payout_extra_stop) || 0,
    ...(tip > 0 ? { tip } : {}),
    surge: 0,
    // Road km the per-km pay used when the server sent it, else straight line.
    distanceKm: row.road_km != null ? Number(row.road_km) : storeCoords && customerCoords ? distanceKm(storeCoords, customerCoords) : 0,
    status,
    placedAt: row.placed_at,
    deliveredAt: row.delivered_at ?? undefined,
    cancelReason: row.cancel_reason ?? undefined,
    tripId: row.trip_id ?? undefined,
    paymentMethod: row.payment_method === 'online' ? 'online' : 'cod',
    cashToCollect: Number(row.cash_to_collect) || 0,
    hasMeat: row.has_meat === true,
    packing: row.status === 'placed',
    readyAt: row.status === 'placed' ? readyAtOf(row.preparation_deadline_at) : null,
  };
}

// The rider's own delivery history from the server (GET /rider/assignments
// without view=sync, newest first): the source of truth, so a reinstall or a
// new phone still shows past deliveries. One page of up to `limit` rows.
export async function fetchAssignmentHistory(limit = 100): Promise<RawAssignment[]> {
  const { apiRequest } = await import('./client');
  const page: { items: RawAssignment[] } = await apiRequest(`/rider/assignments?page=1&limit=${limit}`);
  return page.items;
}

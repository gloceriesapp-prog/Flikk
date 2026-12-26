// Automated rider dispatch — explicit CLAUDE.md scope override (see that
// file's own Scope discipline section). Backs the three real endpoints
// backend/src/routes/rider.ts adds for this: presence/location, the
// "available pickups near me" list, and the atomic accept-race itself.

import { apiRequest, ApiError } from './client';
import { distanceKm } from '../utils/geo';
import type { Coordinates } from '../data/mockOrders';
import { readyAtOf } from '../utils/storePacking';

// Fallback for how long an offer stays open before the dispatch worker
// widens it — the real value is the admin's delivery_settings.
// dispatch_step_seconds, sent per offer as offer_window_seconds (migration
// 113). Used to turn the server's dispatch_broadcast_at into a real
// countdown deadline.
export const DISPATCH_OFFER_WINDOW_MS = 45_000;

export function updateRiderStatus(patch: { status?: 'online' | 'offline'; lat?: number; lng?: number }): Promise<void> {
  return apiRequest('/rider/status', { method: 'PATCH', body: patch });
}

interface RawDispatchOffer {
  has_meat?: boolean;
  id: string;
  order_number: string;
  trip_id: string | null;
  // 'placed' = the store accepted and is still packing; 'packed' = ready.
  // Absent from an older backend (which only ever offered packed orders).
  status?: 'placed' | 'packed';
  preparation_deadline_at?: string | null;
  // What the rider earns for this order or whole trip (admin pay rule).
  rider_payout: number;
  // Customer tip inside rider_payout, and the road km per-km pay used
  // (absent from an older backend).
  rider_tip?: number;
  road_km?: number | null;
  stores: { name: string; lat: number | null; lng: number | null; manual_address?: string | null; address_line?: string | null } | null;
  addresses: { line1: string; landmark: string | null; latitude: number | null; longitude: number | null } | null;
  order_items: { quantity: number }[] | null;
  dispatch_broadcast_at: string | null;
  // Admin-set ring window in seconds (absent from an older backend).
  offer_window_seconds?: number | null;
  distance_m: number | null;
  payment_method: 'cod' | 'online';
  cash_to_collect: number;
  // Absent from an older backend.
  cash_limit_blocked?: boolean;
}

export interface DispatchOffer {
  // Meat or fish to collect: that store is the last pickup.
  hasMeat?: boolean;
  orderId: string;
  orderNumber: string;
  storeName: string;
  // Pickup address ('' when the store has none on file).
  storeAddress: string;
  // Shared by every order in one multi-store trip; accepting one accepts the
  // whole trip (null for a single-store order).
  tripId: string | null;
  payout: number;
  // The customer's tip inside payout (0 = none).
  tip: number;
  // Rider → store (from the RPC's own distance_m). storeToDropKm is the
  // store → customer leg (straight-line from the two coords). totalKm is
  // the sum — the whole job the rider signs up for, what the offer's
  // "total distance" tile shows.
  pickupKm: number;
  storeToDropKm: number;
  totalKm: number;
  // Human label for the drop end of the route (landmark or address line),
  // e.g. "Manipal" — not the customer's name (privacy pre-acceptance).
  dropLabel: string;
  itemCount: number;
  // Only present when BOTH ends have real coords — the offer card guards
  // its map/route preview on this so a phantom {0,0} never renders as
  // null-island (see plan blocker on addresses.latitude/longitude).
  storeCoords: Coordinates | null;
  dropCoords: Coordinates | null;
  // Real per-offer countdown deadline (epoch ms): dispatch_broadcast_at +
  // DISPATCH_OFFER_WINDOW_MS. null when the server didn't send a broadcast
  // timestamp — the ring then falls back to its mount-seeded window.
  expiresAt: number | null;
  // Admin-set ring window (seconds) the deadline was derived from; the
  // countdown ring's full arc. Absent when the server did not send one.
  windowSeconds?: number;
  // Cash on delivery: the rider collects cashToCollect at the door.
  paymentMethod: 'cod' | 'online';
  cashToCollect: number;
  // The rider holds too much unsettled cash to take this cash order
  // (backend lib/riderCashLimit.ts); accepting is refused until they deposit.
  cashLimitBlocked: boolean;
  // The store is still packing: the rider can accept and ride over now, and
  // picks up once the store marks it packed. readyAt: the store's expected
  // finish time (epoch ms), null when the store set no preparation time.
  packing: boolean;
  readyAt: number | null;
}

function coordsOf(lat: number | null | undefined, lng: number | null | undefined): Coordinates | null {
  return lat != null && lng != null && (lat !== 0 || lng !== 0) ? { latitude: lat, longitude: lng } : null;
}

function toDispatchOffer(row: RawDispatchOffer): DispatchOffer {
  const storeCoords = coordsOf(row.stores?.lat, row.stores?.lng);
  const dropCoords = coordsOf(row.addresses?.latitude, row.addresses?.longitude);
  const pickupKm = row.distance_m != null ? Math.round((row.distance_m / 1000) * 10) / 10 : 0;
  const storeToDropKm = storeCoords && dropCoords ? distanceKm(storeCoords, dropCoords) : 0;
  const itemCount = (row.order_items ?? []).reduce((sum, oi) => sum + oi.quantity, 0);

  return {
    orderId: row.id,
    // orders.order_number (GLO-XXXX-XXXX), generated by the database.
    orderNumber: row.order_number,
    storeName: row.stores?.name ?? 'Store',
    storeAddress: row.stores?.manual_address || row.stores?.address_line || '',
    tripId: row.trip_id,
    // Backend-computed rider payout (whole trip on a trip leg).
    payout: Number(row.rider_payout) || 0,
    tip: Number(row.rider_tip) || 0,
    pickupKm,
    storeToDropKm,
    totalKm: Math.round((pickupKm + storeToDropKm) * 10) / 10,
    dropLabel: row.addresses?.landmark || row.addresses?.line1 || 'Drop location',
    itemCount,
    storeCoords,
    dropCoords,
    expiresAt: row.dispatch_broadcast_at
      ? Date.parse(row.dispatch_broadcast_at) + (row.offer_window_seconds ? row.offer_window_seconds * 1000 : DISPATCH_OFFER_WINDOW_MS)
      : null,
    windowSeconds: row.offer_window_seconds || undefined,
    paymentMethod: row.payment_method === 'online' ? 'online' : 'cod',
    cashToCollect: Number(row.cash_to_collect) || 0,
    cashLimitBlocked: row.cash_limit_blocked === true,
    hasMeat: row.has_meat === true,
    packing: row.status === 'placed',
    readyAt: row.status === 'placed' ? readyAtOf(row.preparation_deadline_at) : null,
  };
}

export async function fetchDispatchOffers(lat: number, lng: number): Promise<DispatchOffer[]> {
  const rows = await apiRequest<RawDispatchOffer[]>(`/rider/dispatch-offers?lat=${lat}&lng=${lng}`);
  return rows.map(toDispatchOffer);
}

export type AcceptDispatchOfferResult = { ok: true } | { ok: false; alreadyTaken: boolean; message: string };

// Never throws — a lost race (ALREADY_TAKEN, 409) is a completely normal,
// expected outcome of a real multi-rider broadcast, not an error the
// caller should have to catch. Any other failure (network, auth) is still
// reported, just via the same result shape rather than a thrown ApiError.
export async function acceptDispatchOffer(orderId: string): Promise<AcceptDispatchOfferResult> {
  try {
    await apiRequest(`/rider/orders/${orderId}/accept`, { method: 'POST' });
    return { ok: true };
  } catch (err) {
    // RIDER_AT_CAPACITY: the rider already holds the admin's maximum active
    // deliveries (migration 113) — not a lost race, so show the server's reason.
    // CASH_LIMIT_REACHED: holding too much unsettled cash for another cash
    // order (backend lib/riderCashLimit.ts) — the message says how much.
    if (err instanceof ApiError && (err.code === 'RIDER_AT_CAPACITY' || err.code === 'CASH_LIMIT_REACHED')) {
      return { ok: false, alreadyTaken: false, message: err.message };
    }
    const alreadyTaken = err instanceof ApiError && err.status === 409;
    return {
      ok: false,
      alreadyTaken,
      message: alreadyTaken ? 'Another rider already accepted this order.' : 'Could not accept this order. Please try again.',
    };
  }
}

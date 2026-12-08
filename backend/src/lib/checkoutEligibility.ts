import { roadKm } from '../utils/geo.js';
import { DEFAULT_ORDERING_HOURS, formatIstMinute, istMinutes, platformIsOpen, type OrderingHours } from './orderingHours.js';
import type { CartItem } from './orderValidation.js';
import type { CheckoutProduct } from './checkoutItems.js';

export const DEFAULT_CHECKOUT_RADIUS_KM = 12;

// Admin-editable reach rules (delivery_settings, migration 104). Defaults
// match that migration's column defaults.
export interface ReachRules {
  defaultRadiusKm: number;
  roadFactor: number;
  // 0 = a multi-store cart may combine shops at any distance.
  maxStoreSpreadKm: number;
  // Platform ordering window (delivery_settings.ordering_*_minute, migration
  // 112), IST minutes since midnight. Optional so older callers keep 6:00-22:30.
  hours?: OrderingHours;
}
export const DEFAULT_REACH_RULES: ReachRules = { defaultRadiusKm: DEFAULT_CHECKOUT_RADIUS_KM, roadFactor: 1.4, maxStoreSpreadKm: 2 };
export {
  DEFAULT_ORDERING_HOURS, PLATFORM_CLOSE_MINUTE, PLATFORM_OPEN_MINUTE, formatIstMinute, istMinutes, parseOrderingHours, platformIsOpen,
  type OrderingHours,
} from './orderingHours.js';
export function parseStoreTime(value: string | null): number | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})(?::00)?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3]?.toUpperCase();
  if (minute > 59 || (period ? hour < 1 || hour > 12 : hour > 23)) return null;
  if (period) hour = hour % 12 + (period === 'PM' ? 12 : 0);
  return hour * 60 + minute;
}
export function storeIsOpen(store: EligibilityStore, date = new Date()): boolean {
  if (!store.is_active) return false;
  if (store.availability_override != null && store.availability_override_until && Date.parse(store.availability_override_until) > date.getTime()) {
    return store.availability_override;
  }
  // No schedule uses the owner's open/closed toggle. Partial/invalid hours
  // fail closed; equal start/end explicitly means 24 hours.
  if (!store.open_time && !store.close_time) return true;
  const open = parseStoreTime(store.open_time);
  const close = parseStoreTime(store.close_time);
  if (open == null || close == null) return false;
  const minute = istMinutes(date);
  return open === close || (open < close ? minute >= open && minute < close : minute >= open || minute < close);
}
export interface EligibilityStore {
  availability_override?: boolean | null; availability_override_until?: string | null;
  admin_suspended?: boolean | null;
  id: string; zone_id: string; is_active: boolean;
  open_time: string | null; close_time: string | null;
  lat: number | null; lng: number | null; delivery_radius_km: number | null;
}
export interface EligibilityProduct extends CheckoutProduct {
  approval_status: string;
  stock_status: string;
  stock_quantity: number | null;
  stock_tracking_enabled?: boolean;
}
export interface EligibilityAddress {
  id: string; zone_id: string; latitude: number | null; longitude: number | null;
  // Loaded for checkout: the rider needs the door details and who to ask for.
  line1?: string | null; recipient_name?: string | null;
}
// A saved address the rider can deliver to: the typed house/street details
// and a recipient name (their phone falls back to the account's). Only fields
// that were loaded are checked.
export function addressComplete(address: EligibilityAddress): boolean {
  return ['line1', 'recipient_name'].every((field) => !(field in address)
    || (typeof address[field as 'line1'] === 'string' && address[field as 'line1']!.trim().length > 0));
}
export interface AvailabilityIssue { code: string; message: string }
export interface LineAvailability {
  product_id: string; variant_id: string | null; option_id?: string | null; cut_size?: CartItem['cut_size']; serving?: CartItem['serving']; quantity: number;
  eligible: boolean; status: string; message: string | null; availableQuantity: number | null;
}
export function validPin(lat: unknown, lng: unknown): boolean {
  return typeof lat === 'number' && Number.isFinite(lat) && lat >= -90 && lat <= 90
    && typeof lng === 'number' && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}
// options.scheduled: the order is booked into a later delivery slot, so a
// shop or the platform being closed right now doesn't block it (the store
// accepts when it opens). A suspended shop still does.
export function checkoutAvailability(items: CartItem[], products: EligibilityProduct[], stores: EligibilityStore[],
  address: EligibilityAddress | null, activeZoneIds: Set<string>, date = new Date(), rules: ReachRules = DEFAULT_REACH_RULES,
  options: { scheduled?: boolean } = {}) {
  const productById = new Map(products.map((p) => [p.id, p]));
  const storeById = new Map(stores.map((s) => [s.id, s]));
  const requested = new Map<string, number>();
  for (const item of items) requested.set(item.product_id, (requested.get(item.product_id) ?? 0) + item.quantity);
  const flavourTotals = new Map<string, number>();
  for (const item of items) if (item.option_id) flavourTotals.set(item.option_id, (flavourTotals.get(item.option_id) ?? 0) + item.quantity);
  const issues: AvailabilityIssue[] = [];
  const hours = rules.hours ?? DEFAULT_ORDERING_HOURS;
  if (!options.scheduled && !platformIsOpen(date, hours)) issues.push({ code: 'PLATFORM_CLOSED', message: `Ordering is closed. We reopen at ${formatIstMinute(hours.opensMinute)} IST.` });
  if (!address) issues.push({ code: 'ADDRESS_REQUIRED', message: 'Choose a saved delivery address to continue.' });
  else if (!validPin(address.latitude, address.longitude)) issues.push({ code: 'ADDRESS_PIN_REQUIRED', message: 'Add a map pin to your delivery address.' });
  else if (!addressComplete(address)) issues.push({ code: 'ADDRESS_INCOMPLETE', message: 'Complete your delivery address (house details and name) to continue.' });
  else if (!activeZoneIds.has(address.zone_id)) issues.push({ code: 'ZONE_UNAVAILABLE', message: 'Delivery is unavailable in this area.' });
  const lines: LineAvailability[] = items.map((item) => {
    const p = productById.get(item.product_id);
    const store = p ? storeById.get(p.store_id) : undefined;
    const tracked = p?.stock_tracking_enabled === true;
    const available = tracked && p?.stock_quantity != null ? Number(p.stock_quantity) : null;
    const option = item.option_id ? p?.product_options?.find(o => o.id === item.option_id) : undefined;
    const flavourStock = option?.stock_quantity;
    let issue: AvailabilityIssue | null = null;
    if (!p || p.approval_status !== 'approved') issue = { code: 'PRODUCT_UNAVAILABLE', message: 'This product is unavailable.' };
    else if (p.stock_tracking_enabled === false) issue = { code: 'STOCK_UNCONFIRMED', message: 'The shop is updating stock. Try again shortly.' };
    else if (!p.is_in_stock || p.stock_status === 'out_of_stock' || (tracked && (!Number.isInteger(available) || available! <= 0)))
      issue = { code: 'OUT_OF_STOCK', message: 'Out of stock' };
    else if (available != null && (requested.get(p.id) ?? 0) > available)
      issue = { code: 'INSUFFICIENT_STOCK', message: `Only ${available} available. Reduce the quantity.` };
    else if ((item.variant_id && !p.product_variants.some((v) => v.id === item.variant_id))
      || (!item.variant_id && p.product_variants.length > 1 && !p.product_variants.some((v) => v.is_default)))
      issue = { code: 'PACK_UNAVAILABLE', message: 'This pack is unavailable. Choose another pack.' };
    else if (item.variant_id && p.product_variants.some(v => v.id === item.variant_id && (v.stock_quantity === 0 || (p.product_variants.length > 1 && v.stock_quantity == null))))
      issue = { code: 'OUT_OF_STOCK', message: 'This pack is out of stock or stock is being updated.' };
    else if (item.variant_id && p.product_variants.some(v => v.id === item.variant_id && v.stock_quantity != null && v.stock_quantity < item.quantity))
      issue = { code: 'INSUFFICIENT_STOCK', message: 'Reduce the quantity of this pack.' };
    else if (item.option_id && (!option || !option.is_available || flavourStock === 0)) issue = { code: 'OUT_OF_STOCK', message: 'This flavour is out of stock.' };
    else if (item.option_id && flavourStock != null && (flavourTotals.get(item.option_id) ?? 0) > flavourStock) issue = { code: 'INSUFFICIENT_STOCK', message: `Only ${flavourStock} of this flavour available.` };
    else if (!store || !activeZoneIds.has(store.zone_id)) issue = { code: 'STORE_UNAVAILABLE', message: 'This shop is unavailable.' };
    else if (options.scheduled ? store.admin_suspended === true : !storeIsOpen(store, date)) issue = { code: 'STORE_CLOSED', message: 'Shop closed' };
    else if (!validPin(store.lat, store.lng)) issue = { code: 'STORE_UNAVAILABLE', message: 'Delivery from this shop is unavailable.' };
    else if (address && validPin(address.latitude, address.longitude)) {
      const radius = store.delivery_radius_km ?? rules.defaultRadiusKm;
      if (store.zone_id !== address.zone_id || !Number.isFinite(radius) || radius <= 0
        || roadKm({ latitude: address.latitude!, longitude: address.longitude! }, { latitude: store.lat!, longitude: store.lng! }, rules.roadFactor) > radius)
        issue = { code: 'OUT_OF_RANGE', message: 'This shop cannot deliver to your address.' };
    }
    return { product_id: item.product_id, variant_id: item.variant_id ?? null, option_id: item.option_id ?? null, cut_size: item.cut_size ?? null, serving: item.serving ?? null, quantity: item.quantity,
      eligible: !issue, status: issue?.code ?? 'AVAILABLE', message: issue?.message ?? null, availableQuantity: flavourStock == null ? available : Math.min(available ?? flavourStock, flavourStock) };
  });
  const spreadKm = storeSpreadKm(products, items, storeById, rules.roadFactor);
  if (rules.maxStoreSpreadKm > 0 && spreadKm > rules.maxStoreSpreadKm) {
    issues.push({ code: 'STORES_TOO_FAR_APART', message: 'These shops are too far apart to deliver together. Order from one shop at a time.' });
  }
  return { eligible: issues.length === 0 && lines.every((line) => line.eligible), issues, lines };
}

// Widest road distance between any two shops in the cart: one rider collects
// from all of them, so far-apart shops make one slow, underpaid trip.
export function storeSpreadKm(products: EligibilityProduct[], items: CartItem[], storeById: Map<string, EligibilityStore>, roadFactor: number): number {
  const wanted = new Set(items.map((item) => item.product_id));
  const pins = [...new Set(products.filter((p) => wanted.has(p.id)).map((p) => p.store_id))]
    .map((id) => storeById.get(id))
    .filter((s): s is EligibilityStore => !!s && validPin(s.lat, s.lng));
  let widest = 0;
  for (let i = 0; i < pins.length; i++) {
    for (let j = i + 1; j < pins.length; j++) {
      widest = Math.max(widest, roadKm({ latitude: pins[i]!.lat!, longitude: pins[i]!.lng! }, { latitude: pins[j]!.lat!, longitude: pins[j]!.lng! }, roadFactor));
    }
  }
  return widest;
}

// The fee distance for a cart: the farthest of its shops from the address,
// in road km. Null when the address or every shop lacks a valid pin.
export function deliveryDistanceKm(stores: EligibilityStore[], address: EligibilityAddress | null, roadFactor: number): number | null {
  if (!address || !validPin(address.latitude, address.longitude)) return null;
  const distances = stores.filter((s) => validPin(s.lat, s.lng))
    .map((s) => roadKm({ latitude: address.latitude!, longitude: address.longitude! }, { latitude: s.lat!, longitude: s.lng! }, roadFactor));
  return distances.length ? Math.max(...distances) : null;
}

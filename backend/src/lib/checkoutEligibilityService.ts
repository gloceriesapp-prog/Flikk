import { supabase } from '../db/supabase.js';
import { AppError } from './errors.js';
import { readCheckoutCatalog } from './checkoutCatalog.js';
import { parseCheckoutItems } from './checkoutItems.js';
import { checkoutAvailability, deliveryDistanceKm, type EligibilityAddress, type EligibilityProduct, type EligibilityStore } from './checkoutEligibility.js';
import { getDeliverySettings } from './deliverySettings.js';
import { parseOrderingHours } from './orderingHours.js';

function assertAddressId(addressId?: string) {
  if (addressId != null && (typeof addressId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(addressId))) {
    throw new AppError(400, 'INVALID_ADDRESS', 'Choose a valid saved address.');
  }
}

export async function loadCheckoutPricingSnapshot(input: unknown, customerId: string, addressId?: string) {
  assertAddressId(addressId);
  const items = parseCheckoutItems(input);
  // The address, delivery settings and catalogue do not depend on each other,
  // so read them together; only the shop rows wait for the catalogue (they are
  // keyed by its store ids). This saves one database round trip per quote.
  const [products, addressResult, settings] = await Promise.all([
    readCheckoutCatalog(items) as Promise<EligibilityProduct[]>,
    addressId ? supabase.from('addresses').select('id, zone_id, latitude, longitude, line1, recipient_name').eq('id', addressId)
      .eq('user_id', customerId).is('deleted_at', null).maybeSingle() : Promise.resolve({ data: null, error: null }),
    getDeliverySettings(),
  ]);
  if (addressResult.error) throw addressResult.error;
  if (addressId && !addressResult.data) throw new AppError(403, 'ADDRESS_UNAVAILABLE', 'Choose one of your saved delivery addresses.');
  const storeIds = [...new Set(products.map((p) => p.store_id))];
  const storeResult = await supabase.from('stores').select('id, zone_id, is_active, admin_suspended, open_time, close_time, availability_override, availability_override_until, lat, lng, delivery_radius_km').in('id', storeIds);
  if (storeResult.error) throw storeResult.error;
  const address = addressResult.data as EligibilityAddress | null;
  const stores = storeResult.data as EligibilityStore[];
  return { address, stores, products, settings,
    deliveryDistanceKm: deliveryDistanceKm(stores, address, settings.roadDistanceFactor) };
}

// Pricing is readable when a shop/platform is closed. Only this availability
// path reads service zones and evaluates stock, opening hours and orderability.
export async function loadCheckoutAvailability(input: unknown, customerId: string, addressId?: string, options: { scheduled?: boolean } = {}) {
  const items = parseCheckoutItems(input);
  // Reject bad input before any database read starts.
  assertAddressId(addressId);
  // Active zones do not depend on the cart, so read them alongside the snapshot.
  const [snapshot, zoneResult] = await Promise.all([
    loadCheckoutPricingSnapshot(items, customerId, addressId),
    supabase.from('zones').select('id').eq('is_active', true),
  ]);
  const { address, stores, products, settings } = snapshot;
  if (zoneResult.error) throw zoneResult.error;
  const rules = { defaultRadiusKm: settings.defaultDeliveryRadiusKm, roadFactor: settings.roadDistanceFactor, maxStoreSpreadKm: settings.maxStoreSpreadKm,
    hours: parseOrderingHours(settings.orderingOpensMinute, settings.orderingClosesMinute) };
  const zones = new Set((zoneResult.data ?? []).map((zone) => zone.id));
  const now = new Date();
  const result = checkoutAvailability(items, products, stores, address, zones, now, rules, options);
  // Could the same cart be placed if booked for later (shop closed now)?
  const scheduledEligible = options.scheduled ? result.eligible
    : result.eligible || checkoutAvailability(items, products, stores, address, zones, now, rules, { scheduled: true }).eligible;
  return { ...result, scheduledEligible, address, products, settings,
    deliveryDistanceKm: deliveryDistanceKm(stores, address, settings.roadDistanceFactor) };
}
export async function requireCheckoutEligibilitySnapshot(input: unknown, customerId: string, addressId?: string, options: { scheduled?: boolean } = {}) {
  const result = await loadCheckoutAvailability(input, customerId, addressId, options);
  if (!result.eligible) {
    const issue = result.lines.find((line) => !line.eligible) ?? result.issues[0]!;
    throw new AppError(409, 'CHECKOUT_INELIGIBLE', issue.message ?? 'Some items cannot be ordered. Review your cart.');
  }
  return { address: result.address!, products: result.products, settings: result.settings, deliveryDistanceKm: result.deliveryDistanceKm };
}

// Preserve the address-only contract for other callers. The quote pipeline
// consumes the validated catalogue too, within this request only.
export async function requireCheckoutEligibility(input: unknown, customerId: string, addressId?: string) {
  return (await requireCheckoutEligibilitySnapshot(input, customerId, addressId)).address;
}

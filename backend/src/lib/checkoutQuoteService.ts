import { readWelcomeStatus, welcomeRolloutEnabled } from '../welcome-delivery/service.js';
import { applyWelcomeOffer, type QuoteWelcome, type WelcomeReservation } from '../welcome-delivery/policy.js';
import { requireCheckoutEligibilitySnapshot, loadCheckoutPricingSnapshot } from './checkoutEligibilityService.js';
import { AppError } from './errors.js';
import { env } from '../config/env.js';
import { loadCheckoutItems, loadCheckoutDisplayItems, readCheckoutCatalog } from './checkoutCatalog.js';
import { deliveryDistanceKm, type EligibilityStore } from './checkoutEligibility.js';
import { supabase } from '../db/supabase.js';
import { parseCheckoutItems } from './checkoutItems.js';
import { getDeliverySettings } from './deliverySettings.js';
import { calcItemTotal } from './pricing.js';
import { minimumOrderShortfall } from '../../../packages/shared/money/index.js';
import { getCheckoutControls } from './platformSettings.js';
import { lookupPromoForCheckout } from '../routes/promos.js';
import { calculateCheckoutBill, issueQuote, requireConfirmedQuote } from './checkoutQuote.js';
import { activeMorningSlots, activeSlots, cartSchedule, isMorningCart } from './preorders.js';

// Client prices are never trusted: only the line identity and quantity.
function quoteInputItems(input: unknown) {
  return parseCheckoutItems(input).map((item) => ({ product_id: item.product_id, variant_id: item.variant_id, quantity: item.quantity, ...(item.cut_size ? { cut_size: item.cut_size } : {}), ...(item.option_id ? { option_id: item.option_id } : {}), ...(item.serving ? { serving: item.serving } : {}) }));
}

export async function buildCheckoutSnapshot(input: unknown, customerId: string, promoCode?: string, storeId?: string, addressId?: string, tipAmount = 0, deviceKey?: string, purpose: 'checkout'|'scheduled'|'display' = 'checkout') {
  // Quotes return changed prices for review instead of rejecting old prices.
  // Creation rechecks the signed snapshot and the database trigger checks
  // prices/pack labels again inside the order transaction.
  if (promoCode != null && typeof promoCode !== 'string') throw new AppError(400, 'INVALID_PROMO', 'Choose a valid promo code.');
  const inputItems = quoteInputItems(input);
  const context = await (purpose === 'display'
    ? loadCheckoutPricingSnapshot(inputItems, customerId, addressId)
    : requireCheckoutEligibilitySnapshot(inputItems, customerId, addressId, { scheduled: purpose === 'scheduled' }));
  const { address, products, deliveryDistanceKm } = context;
  const items = purpose === 'display' ? await loadCheckoutDisplayItems(inputItems, products) : await loadCheckoutItems(inputItems, storeId, products);
  const itemTotal = calcItemTotal(items.map((item) => ({ unitPrice: item.unit_price_at_order, quantity: item.quantity })));
  const promo = promoCode ? await lookupPromoForCheckout(promoCode, customerId, itemTotal)
    : { promoCodeId: null, discountAmount: 0 };
  const settings = context.settings ?? await getDeliverySettings();
  if (!welcomeRolloutEnabled()) return { items, bill: calculateCheckoutBill(items, settings, promo.discountAmount, deliveryDistanceKm ?? null, tipAmount),
    promoCodeId: promo.promoCodeId, address: address ?? undefined, welcome: undefined as QuoteWelcome | undefined, welcomeReservation: undefined as WelcomeReservation | undefined };
  // The coupon or the welcome step, whichever saves more. Never both.
  const offer = await readWelcomeStatus(customerId, deviceKey);
  const priced = applyWelcomeOffer(calculateCheckoutBill(items, settings, 0, deliveryDistanceKm ?? null, tipAmount), promo, offer, settings);
  return { items, bill: priced.bill, promoCodeId: priced.promoCodeId, address: address ?? undefined, welcome: priced.welcome,
    ...(priced.reservation ? { welcomeReservation: priced.reservation } : {}) };
}
// Platform-wide minimum order (admin Checkout settings, migration 117) on the
// item subtotal before coupon discount. Outside the signed snapshot: the quote
// reports it for the cart, order/trip creation enforces it.
export function minimumOrder(itemTotal: number, minOrderValue: number) {
  return { value: minOrderValue, shortfall: minimumOrderShortfall(itemTotal, minOrderValue) };
}
export function assertMinimumOrder(itemTotal: number, minOrderValue: number) {
  const { value, shortfall } = minimumOrder(itemTotal, minOrderValue);
  if (shortfall > 0) {
    throw new AppError(409, 'BELOW_MINIMUM_ORDER', `The minimum order is ₹${value}. Add items worth ₹${shortfall} more to place this order.`);
  }
}
export async function createCheckoutQuote(input: unknown, customerId: string, promoCode?: string, addressId?: string, tipAmount = 0, deviceKey?: string) {
  const [snapshot, controls] = await Promise.all([buildCheckoutSnapshot(input, customerId, promoCode, undefined, addressId, tipAmount, deviceKey, 'display'), getCheckoutControls()]);
  // Slots the cart could be booked into instead of quick delivery, and for
  // fish delivery types whether the cart must/may be booked. The two slot
  // reads are independent, so they run together.
  const plan = cartSchedule(snapshot.items);
  const [morningSlots, fishSlots] = await Promise.all([
    isMorningCart(snapshot.items) ? activeMorningSlots() : Promise.resolve([]),
    plan.allowed && plan.oneShop ? activeSlots('fish') : Promise.resolve([]),
  ]);
  const schedule = plan.allowed ? { required: plan.required, leadDays: plan.leadDays, oneShop: plan.oneShop, slots: fishSlots } : null;
  return { ...issueQuote(snapshot, customerId, env.supabaseServiceRoleKey), minimumOrder: minimumOrder(snapshot.bill.itemTotal, controls.minOrderValue), morningSlots, schedule };
}
// scheduled: the order carries a delivery slot, so a shop that is closed right
// now may still take it (it is accepted when the shop opens).
export async function confirmCheckoutQuote(input: unknown, customerId: string, token: unknown, promoCode?: string, storeId?: string, addressId?: string, tipAmount = 0, deviceKey?: string, scheduled = false) {
  const snapshot = await buildCheckoutSnapshot(input, customerId, promoCode, storeId, addressId, tipAmount, deviceKey, scheduled ? 'scheduled' : 'checkout');
  requireConfirmedQuote(token, snapshot, customerId, env.supabaseServiceRoleKey);
  assertMinimumOrder(snapshot.bill.itemTotal, (await getCheckoutControls()).minOrderValue);
  return snapshot;
}

// Guest cart (not signed in, POST /checkout/estimate): the same server
// pricing and bill as the quote, for the pin the guest is browsing, with no
// promo, tip or saved address. Display only: it carries no signed token, so
// it can never place an order; signing in fetches the real quote.
export async function createGuestEstimate(input: unknown, pin: { latitude: number; longitude: number }) {
  const inputItems = quoteInputItems(input);
  const products = await readCheckoutCatalog(inputItems);
  const items = await loadCheckoutDisplayItems(inputItems, products);
  const storeIds = [...new Set(items.map((item) => item.store_id))];
  const [stores, settings, controls] = await Promise.all([
    supabase.from('stores').select('id, lat, lng').in('id', storeIds), getDeliverySettings(), getCheckoutControls()]);
  if (stores.error) throw stores.error;
  const distance = deliveryDistanceKm((stores.data ?? []) as EligibilityStore[],
    { id: 'pin', zone_id: '', latitude: pin.latitude, longitude: pin.longitude }, settings.roadDistanceFactor);
  const bill = calculateCheckoutBill(items, settings, 0, distance, 0);
  return { items, bill, minimumOrder: minimumOrder(bill.itemTotal, controls.minOrderValue) };
}

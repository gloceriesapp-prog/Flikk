// All money arithmetic shared by the backend and the apps. Pure: no database,
// no HTTP, no settings lookup. Edit src/index.ts, then run
// `cd backend && pnpm money:build` (a test fails if the output is stale).
//
// Units: the database and the API carry RUPEES (numbers with 2 decimals); the
// store ledger and Razorpay carry PAISE (integers). Names say which: anything
// called ...Paise is integer paise, everything else is rupees.
//
// Rounding: half up to the nearest paisa, once, at the end of each step.
//
// The rupee functions are the formulas the backend already used, moved here
// unchanged. Where whole-paise maths would give another answer they stay as
// they are, and docs/money-map.md ("Where whole paise would differ") lists the
// case. Do not "fix" one of those without the owner's decision.
// ── Units and rounding ─────────────────────────────────────────────────────
export function round2(rupees) {
    return Math.round(rupees * 100) / 100;
}
export function toPaise(rupees) {
    return Math.round(rupees * 100);
}
export function fromPaise(paise) {
    return paise / 100;
}
// For amounts sent to the payment provider: refuses anything that is not a
// real, non-negative amount. Accepts a numeric string (some drivers send one).
export function toPaiseStrict(rupees) {
    const value = typeof rupees === 'string' ? Number(rupees) : rupees;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || !Number.isSafeInteger(Math.round(value * 100)))
        throw new Error('Invalid rupee amount');
    return Math.round(value * 100);
}
export function sumRupees(amounts) {
    return round2(amounts.reduce((sum, amount) => sum + amount, 0));
}
export function calcItemTotal(lines) {
    return round2(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0));
}
// Store price + platform markup, never above MRP; a store price already above
// MRP is charged as is. Same rule as the database's customer_unit_price().
export function customerUnitPrice(storePrice, markup, mrp) {
    const withMarkup = round2(storePrice + Math.max(Number(markup ?? 0), 0));
    if (mrp == null || !(Number(mrp) > 0))
        return withMarkup;
    return Math.max(storePrice, Math.min(withMarkup, Number(mrp)));
}
// Never negative, however large the discount.
export function calcOrderTotal(itemTotal, deliveryFee, discountAmount = 0, handlingFee = 0) {
    return round2(Math.max(itemTotal + deliveryFee + handlingFee - discountAmount, 0));
}
export function minimumOrderShortfall(itemTotal, minOrderValue) {
    return round2(Math.max(0, minOrderValue - itemTotal));
}
// Whole paise, one half-up rounding, then capped at max_discount_amount and at
// the item total, never below zero. Identical to the database's
// guard_promo_redemption(), which rejects the order if the two disagree.
export function calcDiscount(itemTotal, rule) {
    const itemPaise = toPaise(itemTotal);
    let paise = rule.discount_type === 'flat'
        ? toPaise(rule.discount_value)
        : Math.floor((itemPaise * toPaise(rule.discount_value) + 5000) / 10000);
    if (rule.max_discount_amount != null)
        paise = Math.min(paise, toPaise(rule.max_discount_amount));
    return fromPaise(Math.max(Math.min(paise, itemPaise), 0));
}
// delivery_settings.extra_stop_fee default (migration 108).
export const DEFAULT_EXTRA_STOP_FEE = 15;
// A stored 0 is valid; only a missing or malformed value uses the fallback.
export function nonNegative(value, fallback) {
    if (value == null || value === '')
        return fallback;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
}
// Depends on the final delivery charge, so waivers are already applied.
export function handlingFeeForDelivery(deliveryFee, settings) {
    return deliveryFee === 0 && settings.freeDeliveryHandlingFee != null
        ? settings.freeDeliveryHandlingFee : settings.handlingFee;
}
// What the customer pays for the shops after the first in one order.
export function additionalShopFee(storeCount, settings) {
    const fee = nonNegative(settings.extraStopFee, DEFAULT_EXTRA_STOP_FEE);
    return round2(fee * Math.max(0, storeCount - 1));
}
// The first tier that covers the road distance; past the last tier, the last
// tier's fee. No tiers, or no known distance, charges the flat fee.
export function distanceDeliveryFee(distanceKm, settings) {
    const tiers = settings.deliveryFeeTiers ?? [];
    if (distanceKm == null || !Number.isFinite(distanceKm) || tiers.length === 0)
        return settings.flatDeliveryFee;
    return (tiers.find((tier) => distanceKm <= tier.upToKm) ?? tiers[tiers.length - 1]).fee;
}
// Free delivery waives the whole fee, extra shops included. The tip goes to
// the rider in full and is added after the discount, so a coupon never eats
// into it. The key order is part of the signed quote (quoteVersion hashes the
// JSON): add new keys at the end and never reorder.
export function calculateCheckoutBill(items, settings, discountAmount, deliveryDistanceKm = null, tipAmount = 0) {
    const storeCount = new Set(items.map((item) => item.store_id)).size;
    const itemTotal = calcItemTotal(items.map((item) => ({ unitPrice: item.unit_price_at_order, quantity: item.quantity })));
    const originalItemTotal = calcItemTotal(items.map((item) => ({ unitPrice: item.variant_mrp_at_order, quantity: item.quantity })));
    const deliveryFree = settings.freeDeliveryEnabled && itemTotal >= settings.freeDeliveryThreshold;
    const baseDeliveryFee = deliveryFree ? 0 : distanceDeliveryFee(deliveryDistanceKm, settings);
    const extraShops = deliveryFree ? 0 : additionalShopFee(storeCount, settings);
    const deliveryFee = round2(baseDeliveryFee + extraShops);
    const handlingFee = handlingFeeForDelivery(deliveryFee, settings);
    const originalBaseDeliveryFee = deliveryFree ? round2(distanceDeliveryFee(deliveryDistanceKm, settings) + additionalShopFee(storeCount, settings)) : undefined;
    const originalHandlingFee = undefined; // No fabricated prior handling fee.
    return { storeCount, itemTotal, originalItemTotal, baseDeliveryFee, additionalShopFee: extraShops, deliveryFee,
        originalBaseDeliveryFee, originalHandlingFee,
        deliveryFeeShowFree: settings.deliveryFeeShowFree ?? true,
        handlingFeeShowFree: settings.handlingFeeShowFree ?? true,
        deliveryDistanceKm: deliveryDistanceKm == null ? null : Math.round(deliveryDistanceKm * 10) / 10,
        handlingFee, discountAmount, tipAmount,
        total: round2(calcOrderTotal(itemTotal, deliveryFee, discountAmount, handlingFee) + tipAmount) };
}
// The welcome offer pays the delivery fee, not handling. Whether a customer
// gets it is decided in backend/src/welcome-delivery/policy.ts.
export function waiveDeliveryFee(bill, settings) {
    const handlingFee = settings ? handlingFeeForDelivery(0, settings) : bill.handlingFee;
    return { ...bill, baseDeliveryFee: 0, additionalShopFee: 0, deliveryFee: 0,
        handlingFee,
        originalHandlingFee: undefined,
        originalBaseDeliveryFee: bill.originalBaseDeliveryFee === undefined ? bill.deliveryFee : round2(bill.originalBaseDeliveryFee + bill.additionalShopFee),
        deliveryFeeShowFree: true,
        total: round2(calcOrderTotal(bill.itemTotal, 0, bill.discountAmount, handlingFee) + bill.tipAmount) };
}
// ── Commission and store payout ────────────────────────────────────────────
// Each line at its own rate, summed, rounded once, then capped. The rate
// multiplication is in floating rupees: on an exact half paisa it can round
// down where whole paise round up (money-map.md, difference 1).
export function calcCommission(lines, capPerOrder = null) {
    const rounded = round2(lines.reduce((sum, line) => sum + line.unitPrice * line.quantity * line.rate, 0));
    return capPerOrder == null ? rounded : round2(Math.min(rounded, capPerOrder));
}
export function calcNetPayout(grossAmount, commissionDeducted) {
    return round2(grossAmount - commissionDeducted);
}
// Mirror of the database's rider_delivery_pay(), which writes the real
// earning. The tip is not included.
// - riderPerKmPayout > 0: riderBasePayout + riderPerKmPayout x each FULL road
//   km, never above riderMaxPayout (when set), plus the extra-shop part below.
// - riderMaxPayout > 0 also caps a flat riderBasePayout.
// - riderBasePayout > 0: exactly riderBasePayout per order or trip, plus
//   riderExtraStopPayout for each extra shop, or the customer's extra-shop fee
//   when that is 0.
// - riderBasePayout = 0: exactly the delivery fee charged; the extra-shop part
//   of that fee is reported as the extra-stop share.
export function riderDeliveryPayout(deliveryFee, extraStops, settings, roadKm = null) {
    const fee = Math.max(0, Number(deliveryFee) || 0);
    const stops = Math.max(0, Math.floor(Number(extraStops) || 0));
    const basePayout = Math.max(0, Number(settings.riderBasePayout) || 0);
    const stopFee = nonNegative(settings.extraStopFee, DEFAULT_EXTRA_STOP_FEE);
    let base;
    let extraStop;
    const stopPayout = Math.max(0, Number(settings.riderExtraStopPayout) || 0);
    const perKm = Math.max(0, Number(settings.riderPerKmPayout) || 0);
    const maxPayout = Math.max(0, Number(settings.riderMaxPayout) || 0);
    if (perKm > 0 || basePayout > 0) {
        const wholeKm = Math.floor(Math.max(0, Number(roadKm) || 0));
        const raw = perKm > 0 ? basePayout + perKm * wholeKm : basePayout;
        base = round2(maxPayout > 0 ? Math.min(raw, maxPayout) : raw);
        extraStop = round2(stopPayout > 0 ? stopPayout * stops : Math.min(fee, stopFee * stops));
    }
    else {
        extraStop = round2(Math.min(fee, stopFee * stops));
        base = round2(fee - extraStop);
    }
    return { amount: round2(base + extraStop), base, extraStop };
}
// Cash the rider collects at the door: nothing is ever collected back.
export function cashToCollect(total, cancelledLegTotals = []) {
    return round2(Math.max(0, total - cancelledLegTotals.reduce((sum, leg) => sum + leg, 0)));
}
// ── Refunds (paise) ────────────────────────────────────────────────────────
// How much of a refund target is still to be sent. Failed attempts free their
// amount again; pending ones still hold it, so nothing is refunded twice.
export function refundProgress(refunds, targetPaise) {
    const reserved = refunds.filter((r) => r.status !== 'failed').reduce((sum, r) => sum + r.amount, 0);
    const completed = refunds.filter((r) => r.status === 'completed').reduce((sum, r) => sum + r.amount, 0);
    return { remaining: Math.max(0, targetPaise - reserved), completed, settled: completed >= targetPaise };
}

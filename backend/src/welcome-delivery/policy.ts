import type { calculateCheckoutBill } from '../lib/checkoutQuote.js';
import { calcOrderTotal, round2 } from '../lib/pricing.js';
import { handlingFeeForDelivery } from '../lib/deliveryFees.js';
import type { DeliverySettings } from '../lib/deliverySettings.js';
import { customerWelcomeOffer, type WelcomeStatus, type WelcomeStep } from './service.js';

type Bill = ReturnType<typeof calculateCheckoutBill>;
// Sent to create_checkout_attempt, which re-checks every field under a lock.
export interface WelcomeReservation { step: number; type: WelcomeStep['type']; value: number; version: number }
export interface QuoteWelcome {
  status: WelcomeStatus['status'];
  current: WelcomeStep | null;
  // Which offer this bill uses. They never stack.
  applied: 'welcome' | 'promo' | null;
  // What the bill's welcome reward takes off the total, in rupees.
  saving: number;
  // Items still to add before the current step applies.
  shortfall: number;
}

// Whole delivery charge waived; handling follows the free-delivery rate.
function withFreeDelivery(bill: Bill, settings: Pick<DeliverySettings, 'handlingFee' | 'freeDeliveryHandlingFee'>): Bill {
  if (bill.deliveryFee === 0) return bill;
  const handlingFee = handlingFeeForDelivery(0, settings);
  return { ...bill, baseDeliveryFee: 0, additionalShopFee: 0, deliveryFee: 0, handlingFee, originalHandlingFee: undefined,
    originalBaseDeliveryFee: bill.deliveryFee, deliveryFeeShowFree: true,
    total: round2(calcOrderTotal(bill.itemTotal, 0, bill.discountAmount, handlingFee) + bill.tipAmount) };
}

// Chooses between the coupon and the customer's current welcome step:
// whichever takes more off the total. A tie goes to the coupon, so the step
// stays for the next order. Both discounts live in bill.discountAmount, which
// reduces only what the customer pays: shop payouts are computed from item
// prices and commission, so Gloceries funds it (backend/PAYOUTS.md).
export function applyWelcomeOffer(plain: Bill, promo: { promoCodeId: string | null; discountAmount: number }, offer: WelcomeStatus,
  settings: Pick<DeliverySettings, 'handlingFee' | 'freeDeliveryHandlingFee'>) {
  const discounted = (amount: number): Bill => ({ ...plain, discountAmount: amount,
    total: round2(calcOrderTotal(plain.itemTotal, plain.deliveryFee, amount, plain.handlingFee) + plain.tipAmount) });
  const promoBill = discounted(promo.discountAmount);
  const step = offer.status === 'active' && offer.current && !offer.current.reserved ? offer.current : null;
  const shortfall = step ? round2(Math.max(0, step.minCart - plain.itemTotal)) : 0;
  const result = (applied: QuoteWelcome['applied'], saving = 0): QuoteWelcome =>
    ({ status: offer.status, current: customerWelcomeOffer(offer).current, applied, saving, shortfall });
  const withoutWelcome = { bill: promoBill, promoCodeId: promo.promoCodeId, reservation: undefined, welcome: result(promo.promoCodeId ? 'promo' : null) };
  if (!step || shortfall > 0) return withoutWelcome;

  // What the step costs the campaign budget.
  const value = step.type === 'free_delivery' ? round2(plain.deliveryFee) : round2(step.amount ?? 0);
  if (offer.budgetLeft != null && value > offer.budgetLeft) return withoutWelcome;
  const bill = step.type === 'flat_off' ? discounted(value) : step.type === 'free_delivery' ? withFreeDelivery(plain, settings) : plain;
  const saving = round2(plain.total - bill.total);
  // A gift is compared at what it is worth, though it takes nothing off the bill.
  const worth = step.type === 'gift' ? value : saving;
  if (promo.promoCodeId && round2(plain.total - promoBill.total) >= worth) return withoutWelcome;
  const reservation: WelcomeReservation = { step: step.step, type: step.type, value, version: offer.version };
  return { bill, promoCodeId: null, reservation, welcome: result('welcome', saving) };
}

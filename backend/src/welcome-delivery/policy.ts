import type { WelcomeOfferConfig } from '../../../packages/welcome-delivery/config.cjs';
import type { calculateCheckoutBill } from '../lib/checkoutQuote.js';
import { calcOrderTotal, round2 } from '../lib/pricing.js';
import { handlingFeeForDelivery } from '../lib/deliveryFees.js';
import type { DeliverySettings } from '../lib/deliverySettings.js';
export type WelcomeStatus = { status: 'inactive' | 'verification_required' | 'eligible' | 'exhausted' | 'expired' | 'unavailable'; remaining: number; identityMode?: 'phone'; feeScope?: 'delivery_only'; budgetRemaining?: number | null; version?: number };
export interface WelcomeReservation { identityMode: 'phone'; feeScope: 'delivery_only'; version: number; waived: number; waivedDelivery: number; waivedHandling: number; distanceKm: number }
export function welcomeAvailable(limit: number, mobileUsed: number, mobileReserved: number) {
  return Math.max(0, limit - mobileUsed - mobileReserved);
}
export function applyWelcomeDelivery(bill: ReturnType<typeof calculateCheckoutBill>, config: WelcomeOfferConfig, eligibility: WelcomeStatus,
  distanceKm: number | null, settings?: Pick<DeliverySettings, 'handlingFee' | 'freeDeliveryHandlingFee' | 'originalHandlingFee'>, now = Date.now()) {
  const active = config.enabled && (!config.startsAt || Date.parse(config.startsAt)<=now) && (!config.endsAt || Date.parse(config.endsAt)>now);
  const waived = round2(bill.deliveryFee);
  // The mode is returned by the database, never inferred from a client header.
  // An old database cannot accidentally enable the new phone-only policy.
  if (!active || eligibility.identityMode !== 'phone' || eligibility.feeScope !== 'delivery_only' || eligibility.status !== 'eligible' || eligibility.remaining<1 || eligibility.version!==config.version || waived<=0
    || (eligibility.budgetRemaining!=null && eligibility.budgetRemaining<waived)
    || bill.itemTotal<config.minCartValue || distanceKm==null || distanceKm>config.maxDistanceKm) return { bill, reservation: undefined };
  const reservation: WelcomeReservation = { identityMode: 'phone', feeScope: 'delivery_only', version: config.version, waived, waivedDelivery: bill.deliveryFee, waivedHandling: 0, distanceKm };
  const handlingFee = settings ? handlingFeeForDelivery(0, settings) : bill.handlingFee;
  return { bill: { ...bill, baseDeliveryFee: 0, additionalShopFee: 0, deliveryFee: 0,
    handlingFee,
    originalHandlingFee: undefined,
    originalBaseDeliveryFee: bill.originalBaseDeliveryFee === undefined ? bill.deliveryFee : round2(bill.originalBaseDeliveryFee + bill.additionalShopFee),
    deliveryFeeShowFree: true,
    total: round2(calcOrderTotal(bill.itemTotal, 0, bill.discountAmount, handlingFee) + bill.tipAmount) }, reservation };
}

import type { CheckoutQuote } from '../../../api/checkout';
import type { DeliverySettings } from '../../../api/deliverySettings';
import type { CartItem } from '../../../store/useCartStore';

const valid = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const round = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

// Display only: cached item prices and real cached fee settings. This estimate
// has no token and never supplies payment/order creation. Offers require a quote.
export function estimateCartBill(items: CartItem[], settings?: DeliverySettings, tip = 0): CheckoutQuote['bill'] | undefined {
  if (!items.length || !settings || !valid(settings.flatDeliveryFee) || !valid(settings.handlingFee)
    || items.some(item => !valid(item.price) || !Number.isInteger(item.quantity) || item.quantity < 1)) return undefined;
  const storeCount = new Set(items.map(item => item.storeId)).size;
  const itemTotal = round(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
  const originalItemTotal = round(items.reduce((sum, item) => sum + Math.max(item.price, valid(item.originalPrice) ? item.originalPrice : item.price) * item.quantity, 0));
  const free = settings.freeDeliveryEnabled && valid(settings.freeDeliveryThreshold) && itemTotal >= settings.freeDeliveryThreshold;
  if (!free && storeCount > 1 && !valid(settings.extraStopFee)) return undefined;
  const baseDeliveryFee = free ? 0 : settings.flatDeliveryFee;
  const additionalShopFee = free ? 0 : round(Math.max(0, storeCount - 1) * (settings.extraStopFee ?? 0));
  const deliveryFee = round(baseDeliveryFee + additionalShopFee);
  const handlingFee = deliveryFee === 0 && valid(settings.freeDeliveryHandlingFee) ? settings.freeDeliveryHandlingFee : settings.handlingFee;
  const tipAmount = valid(tip) ? tip : 0;
  return { storeCount, itemTotal, originalItemTotal, baseDeliveryFee, additionalShopFee, deliveryFee,
    handlingFee, discountAmount: 0, tipAmount,
    originalBaseDeliveryFee: free ? settings.flatDeliveryFee + Math.max(0, storeCount - 1) * (settings.extraStopFee ?? 0) : undefined,
    originalHandlingFee: undefined,
    deliveryFeeShowFree: settings.deliveryFeeShowFree, handlingFeeShowFree: settings.handlingFeeShowFree,
    total: round(itemTotal + deliveryFee + handlingFee + tipAmount) };
}

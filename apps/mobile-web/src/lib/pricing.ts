// Bill shown while shopping, from the live /delivery-settings. Maths runs in
// paise so fees like ₹6.70 never drift. The backend quote is authoritative at
// checkout (distance tiers, coupons, minimum order); this is the estimate.

export interface DeliveryRules {
  flatDeliveryFee: number;
  freeDeliveryEnabled: boolean;
  freeDeliveryThreshold: number;
  handlingFee: number;
  freeDeliveryHandlingFee: number | null;
  originalHandlingFee: number | null;
}

export interface PricedLine {
  price: number;
  mrp: number;
  quantity: number;
}

export interface Bill {
  itemCount: number;
  itemTotal: number;
  mrpTotal: number;
  productSavings: number;
  deliveryFee: number;
  handlingFee: number;
  handlingFeeStrike: number | null; // crossed-out "was" amount, when higher
  toPay: number;
  totalSavings: number;
  amountToFreeDelivery: number | null; // null when no threshold offer applies
  freeDeliveryProgress: number; // 0..1
}

const paise = (rupees: number) => Math.round(rupees * 100);
const rupees = (p: number) => p / 100;

export function computeBill(lines: PricedLine[], rules: DeliveryRules): Bill {
  let itemCount = 0;
  let item = 0;
  let mrp = 0;
  for (const line of lines) {
    if (line.quantity <= 0) continue;
    itemCount += line.quantity;
    item += paise(line.price) * line.quantity;
    mrp += paise(Math.max(line.mrp, line.price)) * line.quantity;
  }

  const empty = itemCount === 0;
  const threshold = paise(rules.freeDeliveryThreshold);
  const offer = rules.freeDeliveryEnabled && rules.flatDeliveryFee > 0;
  const delivery = empty || (offer && item >= threshold) ? 0 : paise(rules.flatDeliveryFee);
  const standardDelivery = paise(rules.flatDeliveryFee);
  // Same rule as backend handlingFeeForDelivery: free delivery may carry a lower handling fee.
  const handlingRupees = delivery === 0 && rules.freeDeliveryHandlingFee != null ? rules.freeDeliveryHandlingFee : rules.handlingFee;
  const handling = empty ? 0 : paise(handlingRupees);
  const handlingStrike = !empty && rules.originalHandlingFee != null && paise(rules.originalHandlingFee) > handling ? paise(rules.originalHandlingFee) : null;
  const deliverySaved = !empty && offer && delivery === 0 ? standardDelivery : 0;

  return {
    itemCount,
    itemTotal: rupees(item),
    mrpTotal: rupees(mrp),
    productSavings: rupees(mrp - item),
    deliveryFee: rupees(delivery),
    handlingFee: rupees(handling),
    handlingFeeStrike: handlingStrike === null ? null : rupees(handlingStrike),
    toPay: rupees(item + delivery + handling),
    totalSavings: rupees(mrp - item + deliverySaved),
    amountToFreeDelivery: offer ? rupees(Math.max(0, threshold - item)) : null,
    freeDeliveryProgress: offer ? Math.min(1, item / threshold) : 1,
  };
}

export function discountPercent(price: number, mrp: number): number {
  if (mrp <= price || mrp <= 0) return 0;
  return Math.floor(((mrp - price) / mrp) * 100);
}

export const formatRupees = (amount: number) =>
  `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(amount) ? 0 : 2, maximumFractionDigits: 2 })}`;

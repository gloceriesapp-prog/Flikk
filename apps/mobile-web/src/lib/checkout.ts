// Pure checkout rules for the website. Prices, stock, fees and the payable
// amount always come from the backend quote; nothing here decides money.

export interface CheckoutLine {
  product: { id: string };
  choice: { variantId: string | null; optionId: string | null; cutSize: string | null; serving: string | null };
  price: number;
  quantity: number;
}

export interface CheckoutItem {
  product_id: string;
  variant_id: string | null;
  expected_unit_price: number;
  quantity: number;
  option_id?: string;
  cut_size?: string;
  serving?: string;
}

export type PaymentTarget = { orderId: string } | { tripId: string };

// Signed-in calls the browser may make through /api/account/*. Everything
// else (admin, partner, rider, payouts…) is refused before reaching the API.
const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ALLOWED: { method: string; path: RegExp }[] = [
  { method: "GET", path: /^addresses$/ },
  { method: "POST", path: /^addresses$/ },
  { method: "PATCH", path: new RegExp(`^addresses/${ID}(/default)?$`) },
  { method: "DELETE", path: new RegExp(`^addresses/${ID}$`) },
  { method: "POST", path: /^checkout\/quote$/ },
  { method: "POST", path: /^orders$/ },
  { method: "POST", path: /^trips$/ },
  // Tracking and cancelling the customer's own order/trip (backend checks ownership).
  { method: "GET", path: new RegExp(`^(orders|trips)/${ID}(/live)?$`) },
  { method: "PATCH", path: new RegExp(`^orders/${ID}/status$`) },
  { method: "POST", path: new RegExp(`^orders/${ID}/cancel-delayed$`) },
  { method: "POST", path: new RegExp(`^trips/${ID}/cancel$`) },
  { method: "GET", path: /^auth\/customer-onboarding$/ },
  { method: "PATCH", path: /^auth\/customer-onboarding$/ },
  { method: "GET", path: /^payments\/availability$/ },
  { method: "POST", path: /^payments\/(create-order|upi-intent|verify|recovery|abandon)$/ },
];

export const isAllowedAccountCall = (method: string, path: string) =>
  ALLOWED.some((rule) => rule.method === method && rule.path.test(path));

export const toCheckoutItems = (lines: CheckoutLine[]): CheckoutItem[] =>
  lines.map(({ product, choice, price, quantity }) => ({
    product_id: product.id,
    variant_id: choice.variantId,
    expected_unit_price: price,
    quantity,
    ...(choice.optionId ? { option_id: choice.optionId } : {}),
    ...(choice.cutSize ? { cut_size: choice.cutSize } : {}),
    ...(choice.serving ? { serving: choice.serving } : {}),
  }));

// One shop → a single order; several shops → one trip (one payment, one rider).
export function placementFor(storeIds: string[]): { kind: "order"; storeId: string } | { kind: "trip" } {
  const unique = [...new Set(storeIds)];
  if (unique.length === 0) throw new Error("Quote has no items");
  return unique.length === 1 ? { kind: "order", storeId: unique[0] } : { kind: "trip" };
}

// The same cart + address + method reuses its attempt id, so a retried or
// double-tapped "Place order" can never create a second order. A different
// coupon is a different checkout, so it gets its own attempt.
export function attemptKey(items: CheckoutItem[], addressId: string, method: "online" | "cod", promo: string | null = null): string {
  const lines = items
    .map((i) => [i.product_id, i.variant_id, i.option_id, i.cut_size, i.serving, i.quantity].map((x) => x ?? "").join(":"))
    .sort();
  return `${addressId}|${method}|${promo ?? ""}|${lines.join(",")}`;
}

// Coupon problems the quote reports (backend lib/promos.ts codes): show the
// message and drop the coupon, instead of blocking the whole checkout.
export const isCouponError = (code: string) => code.startsWith("PROMO_") || code === "INVALID_PROMO";

// Version-4 UUID for checkout attempt ids. crypto.randomUUID exists only on
// https/localhost; getRandomValues works on plain http (LAN testing) too.
export function newAttemptId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; // version 4
  b[8] = (b[8] & 0x3f) | 0x80; // RFC 4122 variant
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Rider pay rule: packages/shared/money (riderDeliveryPayout), the mirror of the
// database's rider_delivery_pay (migration 20261204140000). The backend shows
// riders the database's own preview (rider_pay_preview); the mirror is the
// fallback and pins the rule in tests. Settings: delivery_settings (migrations
// 104, 108, 20261115090000, 20261204140000).
export { riderDeliveryPayout, type RiderPaySettings, type RiderPayout } from '../../../packages/shared/money/index.js';

// Extra shops the rider visits: distinct shops on legs that were not
// cancelled, minus the first. A single-store order has none.
export function extraStopCount(legs: { store_id: string | null; status: string }[]): number {
  const shops = new Set(legs.filter((leg) => leg.status !== 'cancelled').map((leg) => leg.store_id));
  return Math.max(0, shops.size - 1);
}

import type { PartnerOrder } from '../../screens/orders/data';
export function checklistProgress(order: PartnerOrder) {
  const picked = order.items.filter(item => item.packingState === 'picked').length;
  const unavailable = order.items.filter(item => item.packingState === 'unavailable').length;
  return { picked, unavailable, total: order.items.length, resolved: picked + unavailable,
    ready: picked > 0 && picked + unavailable === order.items.length };
}

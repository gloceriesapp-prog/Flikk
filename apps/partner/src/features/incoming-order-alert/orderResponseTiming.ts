import type { PartnerOrder } from '../../screens/orders/data';

export function pendingIncomingOrders(orders: PartnerOrder[], acknowledged: Set<string>) {
  return orders.filter(order => order.status === 'placed' && order.paymentMode !== 'awaiting_payment' &&
    order.acceptedAtTimestamp == null && !acknowledged.has(order.id));
}

// Only versioned server snapshots use escalation. Existing/scheduled/bulk
// orders retain their original authoritative deadlines.
export function orderResponseTiming(order: PartnerOrder, now: number) {
  const start = order.acceptWindowStartTimestamp ?? order.placedAtTimestamp;
  const deadline = order.acceptanceDeadlineTimestamp;
  if (deadline == null || !Number.isFinite(start) || !Number.isFinite(deadline) || deadline <= start) return null;
  const urgentAt = order.storeResponsePolicyVersion === 1 ? deadline - 120_000 : deadline;
  const halfAt = start + (urgentAt - start) / 2;
  const urgent = now >= urgentAt;
  const expired = now >= deadline;
  return {
    urgent, expired,
    secondsLeft: Math.max(0, Math.ceil(((urgent ? deadline : urgentAt) - now) / 1000)),
    // Never replay historical cues in a burst on resume.
    cues: [start, halfAt, ...(order.storeResponsePolicyVersion === 1 ? [urgentAt] : [])]
      .flatMap((at, index) => now >= at && now < at + 5000 && !expired ? [`${order.id}:${index}`] : []),
  };
}

export function formatResponseCountdown(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// The data-only push the backend sends for a new order
// (backend/src/notifications/merchantOrders.ts merchantMessage). Pure, so
// orderRingPayload.selfcheck.ts runs it under plain Node.

export type OrderRingPayload = { orderId: string; title: string; body: string };

// The push's data object, as the background task receives it (dataString).
export function parseOrderRing(dataString: unknown): OrderRingPayload | null {
  if (typeof dataString !== 'string') return null;
  try {
    const data = JSON.parse(dataString) as Record<string, unknown>;
    if (data.type !== 'order_ring' || typeof data.orderId !== 'string' || !data.orderId) return null;
    return {
      orderId: data.orderId,
      title: typeof data.ringTitle === 'string' && data.ringTitle ? data.ringTitle : 'New order received',
      body: typeof data.ringBody === 'string' ? data.ringBody : 'Open Gloceries Partner to accept.',
    };
  } catch {
    return null;
  }
}

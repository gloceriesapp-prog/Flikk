import { receiptItems } from '../customer-experience/receipt.js';
// Read DTO only. Payment capture and provider verification continue reading
// the original stored total, never this revised customer/rider bill.
export function fulfilmentBill<T extends object>(row: T): T {
  const value = row as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const [original, revised] of [['total','fulfilment_total'],['item_total','fulfilment_item_total'],
    ['discount_amount','fulfilment_discount_amount']] as const) {
    if (value[revised] != null) {
      if (value[original] != null) patch[`original_${original}`] = value[original];
      patch[original] = Number(value[revised]);
    }
  }
  if (value.fulfilment_total != null && value.status === 'cancelled') {
    for (const field of ['delivery_fee','handling_fee','tip_amount']) {
      if (value[field] != null) { patch[`original_${field}`] = value[field]; patch[field] = 0; }
    }
  }
  if (Array.isArray(value.fulfilment_refund_attempts)) {
    const attempts = (value.fulfilment_refund_attempts as { amount_paise: number; status: string }[]).filter(item => item.status !== 'superseded');
    const priority = ['manual_required','failed','processing','queued','completed'];
    if (attempts.length) patch.item_refund = { amount: attempts.reduce((sum, item) => sum + Number(item.amount_paise), 0) / 100,
      status: priority.find(status => attempts.some(item => item.status === status)) ?? 'queued' };
  }
  if (value.trips && typeof value.trips === 'object') patch.trips = fulfilmentBill(value.trips);
  const shown: Record<string, unknown> = { ...row, ...patch };
  for (const field of ['fulfilment_pricing','fulfilment_store_total','fulfilment_commission_amount','fulfilment_total','fulfilment_item_total','fulfilment_discount_amount']) delete shown[field];
  if (Array.isArray(value.order_items)) shown.order_items = receiptItems(value.order_items);
  if (Array.isArray(value.orders)) shown.orders = value.orders.map(order => fulfilmentBill(order));
  return shown as T;
}

export function fulfilmentLive<T extends object>(row: T): T {
  const value = row as Record<string, unknown>;
  if (!Array.isArray(value.fulfilment_refund_attempts)) return row;
  const { fulfilment_refund_attempts, ...rest } = value;
  return { ...rest, item_refund_pending: fulfilment_refund_attempts.some((attempt: { status: string }) => ['queued', 'processing'].includes(attempt.status)) } as T;
}

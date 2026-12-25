interface Payable {
  status: string;
  payment_method?: string | null;
  provider_payment_id?: string | null;
  orders?: Payable[] | null;
}

const needsMoney = (order: Payable) => order.payment_method === 'online' && !order.provider_payment_id;

/**
 * True only for an online order (or trip) whose payment has not arrived. The
 * order list sends no payment fields because the server lists only placed
 * orders (cash, or already paid), so a missing method counts as settled.
 */
export function isUnpaid(order: Payable) {
  if (order.provider_payment_id || ['cancelled', 'failed'].includes(order.status)) return false;
  return order.orders?.length ? order.orders.some(needsMoney) : needsMoney(order);
}

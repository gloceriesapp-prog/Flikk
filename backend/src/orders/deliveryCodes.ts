import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';

interface CustomerCode { order_id: string; code: string }
interface DeliveryResult {
  accepted: boolean;
  error?: string;
  order?: Record<string, unknown>;
  replayed?: boolean;
}

export async function customerDeliveryCodes(customerId: string, orderIds: string[]): Promise<Map<string, string>> {
  if (!orderIds.length) return new Map();
  const { data, error } = await supabase.rpc('customer_delivery_codes', { p_customer: customerId, p_orders: orderIds });
  if (error) throw new AppError(503, 'TRACKING_UNAVAILABLE', 'Delivery details are temporarily unavailable.');
  return new Map(((data as CustomerCode[]) ?? []).map(row => [row.order_id, row.code]));
}

export async function completeDelivery(orderId: string, riderId: string) {
  return (await verifyDelivery(orderId, riderId)).order;
}

// The rider's one-slide "Delivered" (no customer code since migration
// 20261204130000): completes the whole order or trip atomically, with the
// COD cash record. Any code an older app build still sends is ignored.
// replayed: the order was already delivered before this call (a retry or a
// second leg of the same trip), so delivery side effects already happened.
export async function verifyDelivery(orderId: string, riderId: string) {
  const { data, error } = await supabase.rpc('complete_rider_delivery', { p_order: orderId, p_rider: riderId });
  if (error) throw error;
  const result = data as DeliveryResult;
  if (!result.accepted) {
    throw new AppError(
      result.error === 'ORDER_NOT_FOUND' ? 404 : 409,
      result.error ?? 'ORDER_CHANGED',
      'This delivery could not be completed. Pull to refresh or contact support.',
    );
  }
  return { order: result.order!, replayed: result.replayed === true };
}

export async function pruneDeliveryCodes(): Promise<void> {
  const { error } = await supabase.rpc('prune_delivery_codes');
  if (error) throw error;
}

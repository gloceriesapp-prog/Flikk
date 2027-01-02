import { fulfilmentBill } from '../fulfilment/presentation.js';
import { supabase } from '../db/supabase.js';
import { AppError } from '../lib/errors.js';

interface DeliveryResult {
  accepted: boolean;
  error?: string;
  order?: Record<string, unknown>;
  replayed?: boolean;
}

export async function completeDelivery(orderId: string, riderId: string) {
  return (await verifyDelivery(orderId, riderId)).order;
}

// The rider's one-slide "Delivered". There is no customer delivery code
// (removed 2026-12-14, migration 20261214190000): this completes the whole order or trip atomically, with the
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
  return { order: fulfilmentBill(result.order!), replayed: result.replayed === true };
}

export async function pruneDeliveryCodes(): Promise<void> {
  const { error } = await supabase.rpc('prune_delivery_codes');
  if (error) throw error;
}

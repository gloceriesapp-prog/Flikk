// Refunds waiting for approval, for the bell and sidebar badge.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { needsRefundApproval } from './approval';

type OrderFlags = { id: string; trip_id: string | null; payment_method: string | null; checkout_payment_rejected: boolean | null };

export async function countRefundsAwaitingApproval(): Promise<number> {
  const [single, trip] = await Promise.all([
    supabaseAdmin.from('order_refund_jobs').select('order_id, status').is('approved_at', null).in('status', ['queued', 'processing']).limit(500),
    supabaseAdmin.from('trip_refunds').select('trip_id, status').is('approved_at', null).in('status', ['queued', 'processing']).limit(500),
  ]);
  if (single.error) throw single.error;
  if (trip.error) throw trip.error;
  const orderIds = (single.data ?? []).map((j) => j.order_id as string);
  const tripIds = (trip.data ?? []).map((j) => j.trip_id as string);
  if (!orderIds.length && !tripIds.length) return 0;
  const { data, error } = await supabaseAdmin
    .from('orders')
    .select('id, trip_id, payment_method, checkout_payment_rejected')
    .or([orderIds.length && `id.in.(${orderIds.join(',')})`, tripIds.length && `trip_id.in.(${tripIds.join(',')})`].filter(Boolean).join(','));
  if (error) throw error;
  const orders = (data ?? []) as OrderFlags[];
  const flags = (rows: OrderFlags[]) => rows.map((o) => ({ paymentMethod: o.payment_method, checkoutPaymentRejected: o.checkout_payment_rejected }));
  return (
    (single.data ?? []).filter((j) => needsRefundApproval({ status: j.status, approvedAt: null }, flags(orders.filter((o) => o.id === j.order_id)))).length +
    (trip.data ?? []).filter((j) => needsRefundApproval({ status: j.status, approvedAt: null }, flags(orders.filter((o) => o.trip_id === j.trip_id)))).length
  );
}

// Real refund visibility for the founder — every order whose refund_status is
// anything other than 'none'. Ordered by what needs a human first:
// manual_required (legacy-provider payment the system can't refund through
// the original provider), failed, processing, completed. Also the cancelled
// orders with nothing to refund, so every cancellation can be seen. Admin only
// reads here; the backend refund worker is the only place that calls Razorpay.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import type { PaymentProvider, RefundStatus } from '@/lib/types';
import { needsRefundApproval, refundProblem } from '@/lib/refunds/approval';

export interface RefundOrder {
  id: string;
  orderNumber: string;
  total: number;
  refundStatus: Exclude<RefundStatus, 'none'>;
  paymentProvider: PaymentProvider;
  // Original provider order id from checkout_payment_sessions.
  providerOrderId: string | null;
  providerPaymentId: string | null;
  // For a manual refund this holds the bank/UPI reference the founder entered.
  providerRefundId: string | null;
  cancelReason: string | null;
  cancelledBy: string | null;
  status: string;
  // Leg of a multi-store trip: refunded once for the whole trip (Trip refunds).
  tripId: string | null;
  refundedAt: string | null;
  // Single orders only; a trip's approval is on its Trip refunds row.
  needsApproval: boolean;
  refundPaise: number;
  problem: string | null;
}

export interface NothingToRefund {
  id: string;
  orderNumber: string;
  total: number;
  cancelReason: string | null;
  cancelledBy: string | null;
  paymentMethod: string;
}

export interface RefundsResponse {
  refunds: RefundOrder[];
  nothingToRefund: NothingToRefund[];
}

const STATUS_RANK: Record<RefundOrder['refundStatus'], number> = { manual_required: 0, failed: 1, processing: 2, completed: 3 };

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;

  try {
    const [{ data, error }, { data: unpaid, error: unpaidErr }] = await Promise.all([
      supabaseAdmin
        .from('orders')
        .select('id, order_number, total, status, refund_status, payment_method, payment_provider, provider_payment_id, provider_refund_id, cancel_reason, cancelled_by, checkout_payment_rejected, refunded_at, trip_id')
        .neq('refund_status', 'none')
        .order('placed_at', { ascending: false }),
      // Cash on delivery, or never paid: no money was taken.
      supabaseAdmin
        .from('orders')
        .select('id, order_number, total, payment_method, cancel_reason, cancelled_by')
        .eq('status', 'cancelled')
        .eq('refund_status', 'none')
        .or('payment_method.eq.cod,provider_payment_id.is.null')
        .order('placed_at', { ascending: false })
        .limit(50),
    ]);
    if (error) throw error;
    if (unpaidErr) throw unpaidErr;

    const rows = data ?? [];
    const ids = rows.map((r) => r.id);
    const [{ data: sessions, error: sessionsErr }, { data: jobs, error: jobsErr }] = ids.length
      ? await Promise.all([
          supabaseAdmin.from('checkout_payment_sessions').select('target_id, provider_order_id').eq('kind', 'order').in('target_id', ids),
          supabaseAdmin.from('order_refund_jobs').select('order_id, status, target_paise, last_error, approved_at').in('order_id', ids),
        ])
      : [{ data: [], error: null }, { data: [], error: null }];
    if (sessionsErr) throw sessionsErr;
    if (jobsErr) throw jobsErr;
    const providerOrderIds = new Map((sessions ?? []).map((s) => [s.target_id, s.provider_order_id as string | null]));
    const jobByOrder = new Map((jobs ?? []).map((j) => [j.order_id, j]));

    const refunds: RefundOrder[] = rows
      .map((row) => {
        const job = row.trip_id ? undefined : jobByOrder.get(row.id);
        const needsApproval = needsRefundApproval(job && { status: job.status, approvedAt: job.approved_at }, [
          { paymentMethod: row.payment_method, checkoutPaymentRejected: row.checkout_payment_rejected },
        ]);
        return {
          id: row.id,
          orderNumber: row.order_number,
          total: row.total,
          refundStatus: row.refund_status as RefundOrder['refundStatus'],
          paymentProvider: (row.payment_provider === 'razorpay' || row.payment_provider === 'cashfree' ? row.payment_provider : 'unknown') as PaymentProvider,
          providerOrderId: providerOrderIds.get(row.id) ?? null,
          providerPaymentId: row.provider_payment_id,
          providerRefundId: row.provider_refund_id,
          cancelReason: row.cancel_reason,
          cancelledBy: row.cancelled_by,
          status: row.status,
          tripId: row.trip_id,
          refundedAt: row.refunded_at,
          needsApproval,
          refundPaise: job ? Number(job.target_paise) : Math.round(Number(row.total) * 100),
          problem: needsApproval ? null : refundProblem(row.refund_status, job?.last_error),
        };
      })
      .sort((a, b) => (STATUS_RANK[a.refundStatus] ?? 9) - (STATUS_RANK[b.refundStatus] ?? 9));

    const nothingToRefund: NothingToRefund[] = (unpaid ?? []).map((row) => ({
      id: row.id,
      orderNumber: row.order_number,
      total: row.total,
      cancelReason: row.cancel_reason,
      cancelledBy: row.cancelled_by,
      paymentMethod: row.payment_method,
    }));

    return NextResponse.json({ refunds, nothingToRefund } satisfies RefundsResponse);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load refunds.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

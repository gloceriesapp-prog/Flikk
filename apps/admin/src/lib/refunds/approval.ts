// Refund approval (migration 20261229100000): money for a cancelled or failed
// order waits until an admin approves it. Mirrors the worker's claim rule:
// money that arrived after checkout closed (or after a switch to cash) is a
// charge for nothing and goes back without approval.

export interface ApprovalJob { status: string; approvedAt: string | null }
export interface ApprovalOrder { paymentMethod: string | null; checkoutPaymentRejected: boolean | null }

export function needsRefundApproval(job: ApprovalJob | null | undefined, orders: ApprovalOrder[]): boolean {
  if (!job || job.approvedAt || (job.status !== 'queued' && job.status !== 'processing')) return false;
  return !orders.some((o) => o.checkoutPaymentRejected || o.paymentMethod === 'cod');
}

// Why an approved refund has not gone through, in the admin's words.
export function refundProblem(status: string, lastError: string | null | undefined): string | null {
  if (status === 'completed') return null;
  if (lastError && /insufficient_balance|merchant balance/i.test(lastError)) {
    return status === 'failed'
      ? 'Razorpay balance is too low. Add money in the Razorpay dashboard, then press Retry.'
      : 'Razorpay balance is too low. Add money in the Razorpay dashboard; it retries by itself.';
  }
  if (status === 'failed') return 'Razorpay did not send it. Press Retry. If it fails again, check this payment in the Razorpay dashboard.';
  if (status === 'manual_required') return lastError ?? 'Pay the customer yourself, then record the bank/UPI reference.';
  return lastError ? 'Razorpay has not confirmed it yet. It retries by itself.' : null;
}

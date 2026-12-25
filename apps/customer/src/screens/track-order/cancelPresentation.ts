import {
  riderCancelReasonLabel,
  riderDeliveryFailureReasonLabel,
} from '@gloceries/shared';
import type { ApiOrder } from '../../api/orders';

export type OrderOutcomeCategory = 'store' | 'rider' | 'payment' | 'customer' | 'system';

export interface OrderOutcomeCopy {
  headline: string;
  detail: string;
  category: OrderOutcomeCategory;
}

export type RefundTone = 'amber' | 'green' | 'red' | 'neutral';

export interface OrderRefundSummary {
  pillLabel: string;
  title: string;
  message: string;
  tone: RefundTone;
  canViewRefund: boolean;
  needsSupport: boolean;
}

const KNOWN_REASON_COPY: Record<string, OrderOutcomeCopy> = {
  store_no_response: {
    headline: 'Store didn’t accept in time',
    detail: 'Auto-cancelled as the store didn’t confirm.',
    category: 'store',
  },
  store_out_of_stock: {
    headline: 'Items out of stock',
    detail: 'Some items weren’t available at the store.',
    category: 'store',
  },
  store_closed: {
    headline: 'Store is closed',
    detail: 'The store closed before preparing your order.',
    category: 'store',
  },
  store_too_busy: {
    headline: 'Store was too busy',
    detail: 'The store couldn’t take new orders right now.',
    category: 'store',
  },
  store_price_or_item_issue: {
    headline: 'Item issue at store',
    detail: 'Cancelled due to a price or item issue.',
    category: 'store',
  },
  store_refused_handover: {
    headline: 'Pickup couldn’t be completed',
    detail: 'The store couldn’t hand over this order.',
    category: 'store',
  },
  long_wait_at_store: {
    headline: 'Pickup delayed',
    detail: 'Handover took too long at the store.',
    category: 'rider',
  },
  vehicle_breakdown: {
    headline: 'Delivery issue',
    detail: 'Our rider ran into a vehicle issue.',
    category: 'rider',
  },
  unsafe_conditions: {
    headline: 'Unsafe to deliver',
    detail: 'Conditions weren’t safe for delivery.',
    category: 'rider',
  },
  delivery_timeout: {
    headline: 'Delivery timed out',
    detail: 'Couldn’t deliver within the time window.',
    category: 'system',
  },
  customer_unreachable: {
    headline: 'Couldn’t reach you',
    detail: 'Rider couldn’t connect during delivery.',
    category: 'customer',
  },
  wrong_address: {
    headline: 'Incorrect address',
    detail: 'The delivery address couldn’t be verified.',
    category: 'customer',
  },
  address_not_found: {
    headline: 'Address not found',
    detail: 'Rider couldn’t locate the delivery address.',
    category: 'customer',
  },
  customer_refused_delivery: {
    headline: 'Delivery declined',
    detail: 'The order was declined at the doorstep.',
    category: 'customer',
  },
  customer_cancelled: {
    headline: 'Cancelled by you',
    detail: 'Cancelled before pickup.',
    category: 'customer',
  },
  'ordered by mistake': {
    headline: 'Cancelled by you',
    detail: 'Reason: Ordered by mistake.',
    category: 'customer',
  },
  'changed my mind': {
    headline: 'Cancelled by you',
    detail: 'Reason: Changed my mind.',
    category: 'customer',
  },
  'taking too long': {
    headline: 'Cancelled by you',
    detail: 'Reason: Taking too long.',
    category: 'customer',
  },
  'found it cheaper elsewhere': {
    headline: 'Cancelled by you',
    detail: 'Reason: Found it cheaper elsewhere.',
    category: 'customer',
  },
};

function looksLikeRawCode(value: string): boolean {
  return !value.includes(' ') && /^[a-z0-9_:-]+$/i.test(value);
}

function formatRupeeAmount(amount: number | null | undefined): string | null {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Number.isInteger(num) ? `₹${num}` : `₹${num.toFixed(2)}`;
}

export function getOrderOutcomeCopy(
  reason: string | null | undefined,
  status: 'cancelled' | 'failed',
): OrderOutcomeCopy {
  const fallback: OrderOutcomeCopy =
    status === 'failed'
      ? {
          headline: 'Delivery failed',
          detail: 'This order couldn’t be delivered.',
          category: 'system',
        }
      : {
          headline: 'Order couldn’t be fulfilled',
          detail: 'This order is no longer active.',
          category: 'system',
        };

  const trimmed = reason?.trim();
  if (!trimmed) return fallback;

  const normalized = trimmed.toLowerCase();
  if (normalized === 'other') return fallback;

  const mapped = KNOWN_REASON_COPY[normalized];
  if (mapped) return mapped;

  const riderLabel = riderCancelReasonLabel(trimmed);
  if (riderLabel !== trimmed) {
    return {
      headline: riderLabel,
      detail: 'Cancelled before delivery.',
      category: 'rider',
    };
  }

  const failureLabel = riderDeliveryFailureReasonLabel(trimmed);
  if (failureLabel !== trimmed) {
    return {
      headline: failureLabel,
      detail: 'Couldn’t complete delivery.',
      category: 'rider',
    };
  }

  // Never expose raw snake_case/enum codes like "some_new_reason" to customers.
  if (looksLikeRawCode(trimmed)) return fallback;

  const isPaymentSentence = /payment|checkout/i.test(trimmed);
  return {
    headline: isPaymentSentence ? 'Payment incomplete' : status === 'failed' ? 'Delivery issue' : 'Order cancelled',
    detail: trimmed.endsWith('.') ? trimmed : `${trimmed}.`,
    category: isPaymentSentence ? 'payment' : 'system',
  };
}

export function getOrderRefundSummary(
  order: Pick<
    ApiOrder,
    'payment_method' | 'provider_payment_id' | 'refund_status' | 'provider_refund_id' | 'total'
  >,
): OrderRefundSummary {
  const paidOnline = Boolean(order.provider_payment_id);
  const amount = paidOnline ? formatRupeeAmount(order.total) : null;
  const amountTitle = amount ? `${amount} refund` : 'Refund';
  const status = order.refund_status as string | null | undefined;

  if (!paidOnline) {
    if (order.payment_method === 'cod') {
      return {
        pillLabel: 'No charge',
        title: 'Cash on delivery',
        message: 'Nothing was charged for this order.',
        tone: 'neutral',
        canViewRefund: false,
        needsSupport: false,
      };
    }
    return {
      pillLabel: 'Not charged',
      title: 'No payment deducted',
      message: 'Payment wasn’t completed.',
      tone: 'neutral',
      canViewRefund: false,
      needsSupport: false,
    };
  }

  if (status === 'completed') {
    return {
      pillLabel: 'Refunded',
      title: amountTitle,
      message: 'Credited to your original payment method.',
      tone: 'green',
      canViewRefund: true,
      needsSupport: false,
    };
  }

  if (status === 'failed' || status === 'manual_required') {
    return {
      pillLabel: status === 'failed' ? 'Needs help' : 'In review',
      title: amountTitle,
      message: 'Our team is checking this. No need to pay again.',
      tone: 'red',
      canViewRefund: true,
      needsSupport: true,
    };
  }

  if (status === 'processing' && order.provider_refund_id) {
    return {
      pillLabel: 'Processing',
      title: amountTitle,
      message: 'Usually arrives in 5–7 working days.',
      tone: 'amber',
      canViewRefund: true,
      needsSupport: false,
    };
  }

  if (status === 'none') {
    return {
      pillLabel: 'Pending',
      title: amount ? `${amount} paid online` : 'Paid online',
      message: 'Contact support if your refund is delayed.',
      tone: 'amber',
      canViewRefund: false,
      needsSupport: true,
    };
  }

  // 'queued' or 'processing' before provider accepts the refund.
  return {
    pillLabel: 'Refund queued',
    title: amountTitle,
    message: 'Going back to your original payment method soon.',
    tone: 'amber',
    canViewRefund: true,
    needsSupport: false,
  };
}

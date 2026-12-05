import type { PaymentOrder } from '../types';
export interface PaymentResult {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}
interface Checkout {
  open: () => void;
  on: (event: string, callback: () => void) => void;
}
declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => Checkout;
  }
}
let loading: Promise<void> | null = null;
export function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (!loading)
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      const timeout = setTimeout(() => {
        script.remove();
        loading = null;
        reject(new Error('Payment checkout could not load. Check your connection and retry.'));
      }, 15000);
      script.onload = () => {
        clearTimeout(timeout);
        if (window.Razorpay) resolve();
        else {
          loading = null;
          reject(new Error('Payment checkout is unavailable.'));
        }
      };
      script.onerror = () => {
        clearTimeout(timeout);
        loading = null;
        script.remove();
        reject(new Error('Payment checkout could not load.'));
      };
      document.head.append(script);
    });
  return loading;
}
export async function openCheckout(
  order: PaymentOrder,
  email: string,
  contact: string,
): Promise<PaymentResult | null> {
  await loadCheckout();
  if (!window.Razorpay) throw new Error('Payment checkout unavailable.');
  return new Promise((resolve) => {
    let completed = false;
    const finish = (result: PaymentResult | null) => {
      if (!completed) {
        completed = true;
        resolve(result);
      }
    };
    const checkout = new window.Razorpay!({
      key: order.keyId,
      order_id: order.providerOrderId,
      amount: order.amountPaise,
      currency: order.currency,
      name: 'Gloceries',
      description: 'Your grocery order',
      prefill: { email, contact },
      theme: { color: '#155DFC' },
      handler: (result: PaymentResult) => finish(result),
      modal: { ondismiss: () => finish(null) },
    });
    checkout.on('payment.failed', () => finish(null));
    checkout.open();
  });
}

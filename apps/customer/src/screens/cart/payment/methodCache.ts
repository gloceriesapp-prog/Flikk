import type { PaymentMethod } from '../../../payments/paymentMethod';
import type { UpiApp } from '../../../payments/upiApps';

// The saved payment method and installed UPI apps barely change while the app
// is open. Keep the last answer per signed-in session so reopening the cart
// can enable Pay at once; the cart still refreshes both in the background.
export interface PaymentMethodState { token: string | null; method: PaymentMethod | null; apps: UpiApp[] }

let last: PaymentMethodState | null = null;

export function cachedPaymentMethods(token: string | null): PaymentMethodState | null {
  return last && last.token === token ? last : null;
}

export function rememberPaymentMethods(state: PaymentMethodState) {
  last = state;
}

export function forgetPaymentMethods() {
  last = null;
}

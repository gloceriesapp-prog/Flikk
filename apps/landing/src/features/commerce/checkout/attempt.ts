import type { Target } from '../types';
export interface Attempt {
  id: string;
  kind: 'order' | 'trip';
  owner: string;
  input: Record<string, unknown>;
  target?: Target;
}
const KEY = 'gloceries.web.checkout.v1';
export function readAttempt(owner: string): Attempt | null {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return value &&
      value.owner === owner &&
      /^[0-9a-f-]{36}$/i.test(value.id) &&
      ['order', 'trip'].includes(value.kind) &&
      value.input &&
      typeof value.input === 'object'
      ? value
      : null;
  } catch {
    return null;
  }
}
export function saveAttempt(attempt: Attempt) {
  localStorage.setItem(KEY, JSON.stringify(attempt));
}
export function forgetAttempt() {
  localStorage.removeItem(KEY);
}
export function targetFor(kind: 'order' | 'trip', id: string): Target {
  return kind === 'order' ? { orderId: id } : { tripId: id };
}

// Web Locks coordinate tabs before obtaining an attempt ID. Unsupported browsers
// cannot initiate checkout; they can still recover a payment or browse products.
export async function coordinateCheckout<T>(work: () => Promise<T>): Promise<T> {
  if (!navigator.locks)
    throw new Error('Use an up-to-date browser over HTTPS to check out securely.');
  return navigator.locks.request('gloceries.web.checkout', work);
}

export async function coordinatePayment<T>(work: () => Promise<T>): Promise<T> {
  if (!navigator.locks) throw new Error('Use an up-to-date browser over HTTPS to pay securely.');
  return navigator.locks.request('gloceries.web.payment', { ifAvailable: true }, (lock) => {
    if (!lock)
      throw new Error(
        'A payment is already open in another tab. Finish or close it before trying again.',
      );
    return work();
  });
}

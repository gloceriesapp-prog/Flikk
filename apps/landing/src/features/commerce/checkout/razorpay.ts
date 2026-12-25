// Loads Razorpay's script and opens its window. What it is opened with, and what
// it returns, are checked in razorpayOptions.ts.
import type { PaymentOrder } from '../types';
import { razorpayOptions, razorpayResult, type PaymentResult } from './razorpayOptions';
import { customPayment, installedApps, type CustomChoice, type UpiApp, readUpiQr, type UpiQr } from '../payment/paymentChoice';
// Two Razorpay scripts, both named window.Razorpay: checkout.js opens their
// window (cards), razorpay.js pays from our own page. Each constructor is kept
// as it loads, so neither replaces the other.
interface Checkout {
  open: () => void;
  on?: (event: 'payment.failed', run: (value: { error?: { description?: string } }) => void) => void;
}
interface Custom {
  on: (event: string, callback: (value: { error?: { description?: string } }) => void) => void;
  createPayment: (data: object, options?: { app: string; flow?: 'qr' }) => void;
  emit: (event: string) => void;
  getSupportedUpiIntentApps?: () => Promise<unknown>;
}
type Constructor<T> = new (options: Record<string, unknown>) => T;
declare global {
  interface Window {
    Razorpay?: unknown;
  }
}
const STANDARD = 'https://checkout.razorpay.com/v1/checkout.js';
const CUSTOM = 'https://checkout.razorpay.com/v1/razorpay.js';
const loaded = new Map<string, Promise<unknown>>();
let queue: Promise<unknown> = Promise.resolve();

function load<T>(src: string): Promise<Constructor<T>> {
  let ready = loaded.get(src);
  if (!ready) {
    // One at a time: the global must be read before the next script runs.
    ready = queue.then(
      () =>
        new Promise<unknown>((resolve, reject) => {
          const script = document.createElement('script');
          const fail = () => {
            clearTimeout(timeout);
            script.remove();
            loaded.delete(src);
            reject(new Error('Payment could not load. Check your connection and retry.'));
          };
          const timeout = setTimeout(fail, 15000);
          window.Razorpay = undefined;
          script.src = src;
          script.onload = () => {
            if (!window.Razorpay) return fail();
            clearTimeout(timeout);
            resolve(window.Razorpay);
          };
          script.onerror = fail;
          document.head.append(script);
        }),
    );
    queue = ready.catch(() => {});
    loaded.set(src, ready);
  }
  return ready as Promise<Constructor<T>>;
}

export const loadCheckout = () => load<Checkout>(STANDARD).then(() => {});

export async function openCardWindow(
  order: PaymentOrder,
  email: string,
  contact: string,
): Promise<PaymentResult | null> {
  const Razorpay = await load<Checkout>(STANDARD);
  const options = razorpayOptions(order, email, contact);
  return new Promise((resolve, reject) => {
    let completed = false,
      declined = '';
    const finish = (value: unknown) => {
      if (completed) return;
      completed = true;
      try {
        // Closed after a decline: say why, instead of closing in silence.
        if (value === null && declined) throw new Error(`Card payment failed: ${declined}`);
        resolve(value === null ? null : razorpayResult(value, order.providerOrderId));
      } catch (error) {
        reject(error);
      }
    };
    const card = new Razorpay({
      ...options,
      // Cards only: every other method is chosen on our own page.
      config: {
        display: {
          blocks: { card: { name: 'Credit or debit card', instruments: [{ method: 'card' }] } },
          sequence: ['block.card'],
          preferences: { show_default_blocks: false },
        },
      },
      handler: finish,
      modal: { confirm_close: true, ondismiss: () => finish(null) },
    });
    card.on?.('payment.failed', (value) => {
      declined = value.error?.description ?? 'Your bank declined it.';
    });
    card.open();
  });
}

export interface PreparedPayment {
  /** Call from a click: banks and UPI apps only open from a tap. */
  start: () => Promise<unknown>;
  cancel: () => void;
}

export async function preparePayment(
  order: PaymentOrder,
  choice: CustomChoice,
  email: string,
  contact: string,
  /** Given only when the QR is drawn on our own page. */
  onQr?: (code: UpiQr | 'expired') => void,
): Promise<PreparedPayment> {
  const Razorpay = await load<Custom>(CUSTOM);
  const { data, app } = customPayment(order, choice, email, contact, Date.now(), Boolean(onQr));
  const payment = new Razorpay({ key: order.keyId });
  return {
    start: () =>
      new Promise((resolve, reject) => {
        // The second tap may come long after the first: never pay released stock.
        if (Date.parse(order.expiresAt) <= Date.now())
          return reject(new Error('This checkout has expired. Review your saved order.'));
        let drawn = false;
        // Razorpay can stay silent when it will not give a code: do not wait for ever.
        const silent = onQr
          ? setTimeout(() => {
              payment.emit('payment.cancel');
              reject(new Error('Razorpay did not send a QR code. Choose another method.'));
            }, 30000)
          : undefined;
        payment.on('payment.success', (value) => {
          clearTimeout(silent);
          resolve(value);
        });
        payment.on('payment.error', (value) => {
          clearTimeout(silent);
          const reason = value.error?.description ?? 'Payment was not completed.';
          reject(
            new Error(
              onQr && !drawn ? `Razorpay did not create a QR code: ${reason}` : reason,
            ),
          );
        });
        if (onQr)
          payment.on('payment.upi.qr', (value) => {
            const code = readUpiQr(value, order.amountPaise);
            clearTimeout(silent);
            drawn = true;
            if (code) return onQr(code);
            payment.emit('payment.cancel');
            reject(new Error('The payment code did not match this bill. Nothing was charged.'));
          });
        payment.createPayment(data, onQr ? { app: 'any', flow: 'qr' } : app ? { app } : undefined);
      }),
    cancel: () => payment.emit('payment.cancel'),
  };
}

/** Phones open UPI apps; a QR is for scanning with a phone from another screen. */
export const isPhone = () => /Android|iPhone|iPad/i.test(navigator.userAgent);

/** UPI apps on this phone. A website can only ask Razorpay; empty on desktop. */
export async function findUpiApps(keyId: string): Promise<UpiApp[]> {
  if (!isPhone()) return [];
  try {
    const Razorpay = await load<Custom>(CUSTOM);
    const probe = new Razorpay({ key: keyId });
    return installedApps(await probe.getSupportedUpiIntentApps?.());
  } catch {
    return [];
  }
}

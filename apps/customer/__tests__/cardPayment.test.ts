import { NativeModules } from 'react-native';
import type { RazorpayOrder } from '../src/api/payments';
import {
  canPayCardInApp, cardPaymentOptions, failureReason, isCardRelatedFailure, MIN_SECONDS_TO_PAY, secondsLeftToPay,
} from '../src/payments/card/cardPayment';

const now = Date.parse('2026-12-21T10:00:00Z');
const order: RazorpayOrder = {
  provider: 'razorpay', providerOrderId: 'order_ABC123', keyId: 'rzp_test_abc123', amount: 225, amountPaise: 22500,
  currency: 'INR', environment: 'sandbox', expiresAt: '2026-12-21T10:15:00Z',
  customer: { contact: '+919876543210', email: 'buyer@example.com' },
};
const card = { number: '4100 2800 0000 1007', expiry: '05/28', cvv: '123', name: "  r. d'souza " };

describe('card payment options', () => {
  it('uses only server amount, order, key and account contact, with the documented nested card object', () => {
    const options = cardPaymentOptions(order, card, now);
    expect(options).toEqual({
      key_id: 'rzp_test_abc123', order_id: 'order_ABC123', amount: 22500, currency: 'INR',
      email: 'buyer@example.com', contact: '+919876543210', description: 'Groceries and essentials', method: 'card',
      card: { number: '4100280000001007', name: "R. D'SOUZA", expiry_month: '05', expiry_year: '28', cvv: '123' },
      timeout: 900,
    });
  });
  it('refuses an expired checkout or a missing account contact; email is optional', () => {
    expect(() => cardPaymentOptions(order, card, Date.parse('2026-12-21T10:16:00Z'))).toThrow(/expired/);
    expect(() => cardPaymentOptions({ ...order, customer: { email: 'a@b.co' } }, card, now)).toThrow(/another payment method/);
    expect(cardPaymentOptions({ ...order, customer: { contact: '+919876543210' } }, card, now)).not.toHaveProperty('email');
  });
  it('measures time left against the reservation expiry', () => {
    expect(secondsLeftToPay(order, now)).toBe(900);
    expect(secondsLeftToPay(order, Date.parse('2026-12-21T10:13:30Z'))).toBeLessThan(MIN_SECONDS_TO_PAY);
  });
});

describe('failure parsing', () => {
  it('keeps only the machine reason from object or JSON-string errors', () => {
    expect(failureReason({ code: 1, error: { reason: 'card_declined', description: 'Card 4100280000001007 declined' } })).toEqual({ reason: 'card_declined', cancelled: false, detail: 'Card [card] declined' });
    expect(failureReason({ code: 1, description: JSON.stringify({ error: { reason: 'incorrect_otp' } }) })).toEqual({ reason: 'incorrect_otp', cancelled: false, detail: null });
    expect(failureReason({ code: 2, description: 'Payment processing cancelled by user' })).toEqual({ reason: null, cancelled: false, detail: 'Payment processing cancelled by user' });
    expect(failureReason({ error: { reason: 'payment_cancelled' } }).cancelled).toBe(true);
    expect(failureReason(null)).toEqual({ reason: null, cancelled: false, detail: null });
  });
  it('flags only card-related reasons for re-entry', () => {
    expect(isCardRelatedFailure('card_declined')).toBe(true);
    expect(isCardRelatedFailure('authentication_failed')).toBe(true);
    expect(isCardRelatedFailure('payment_timed_out')).toBe(false);
    expect(isCardRelatedFailure(null)).toBe(false);
  });
});

describe('availability', () => {
  afterEach(() => { delete (NativeModules as Record<string, unknown>).RazorpayCustomui; delete (NativeModules as Record<string, unknown>).RazorpayEventEmitterCustom; });
  it('on Android needs only the native module (events come through DeviceEventEmitter)', () => {
    const { Platform } = jest.requireActual<typeof import('react-native')>('react-native');
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
    Object.assign(NativeModules, { RazorpayCustomui: { open: jest.fn() } });
    try { expect(canPayCardInApp(order)).toBe(true); }
    finally { Object.defineProperty(Platform, 'OS', { configurable: true, get: () => original }); }
  });
  it('needs the native SDK and the server-supplied contact', () => {
    expect(canPayCardInApp(order)).toBe(false);
    Object.assign(NativeModules, { RazorpayCustomui: { open: jest.fn() }, RazorpayEventEmitterCustom: {} });
    expect(canPayCardInApp(order)).toBe(true);
    expect(canPayCardInApp({ ...order, customer: undefined })).toBe(false);
  });
});

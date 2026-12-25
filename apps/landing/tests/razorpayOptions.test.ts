import test from 'node:test';
import assert from 'node:assert/strict';
import { razorpayOptions, razorpayResult } from '../src/features/commerce/checkout/razorpayOptions';

const now = Date.parse('2026-01-01T10:00:00Z');
const order = {
  keyId: 'rzp_test_abc123',
  providerOrderId: 'order_abc123',
  amountPaise: 20370,
  currency: 'INR',
  expiresAt: '2026-01-01T10:05:00Z',
  environment: 'sandbox' as const,
};

test('the window uses the server amount and closes when the reservation ends', () => {
  const options = razorpayOptions(order, 'a@example.test', '+910000000000', now);
  assert.equal(options.amount, 20370);
  assert.equal(options.order_id, 'order_abc123');
  assert.equal(options.timeout, 300);
});
test('an expired or inconsistent session never opens', () => {
  const open = (change: object) => () => razorpayOptions({ ...order, ...change }, '', '', now);
  assert.throws(open({ expiresAt: '2026-01-01T09:59:59Z' }), /expired/);
  for (const change of [
    { environment: 'production' },
    { keyId: 'secret' },
    { providerOrderId: 'x' },
    { amountPaise: 0 },
    { amountPaise: 10.5 },
    { currency: 'USD' },
  ])
    assert.throws(open(change), /could not be verified/);
});
test('only a result for this order is forwarded', () => {
  const result = { razorpay_order_id: 'order_abc123', razorpay_payment_id: 'pay_1', razorpay_signature: 'a'.repeat(64) };
  assert.deepEqual(razorpayResult(result, 'order_abc123'), result);
  assert.throws(() => razorpayResult(result, 'order_other'), /needs checking/);
  assert.throws(() => razorpayResult({ ...result, razorpay_signature: 'nope' }, 'order_abc123'), /needs checking/);
});
test('the receipt email is optional', () => {
  assert.deepEqual(razorpayOptions(order, '', '+910000000000', now).prefill, { contact: '+910000000000' });
});

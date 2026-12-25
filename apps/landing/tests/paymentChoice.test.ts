import test from 'node:test';
import assert from 'node:assert/strict';
import { customPayment, installedApps, readUpiQr, validEmail, isTestOrder } from '../src/features/commerce/payment/paymentChoice';

const order = {
  keyId: 'rzp_test_abc123',
  providerOrderId: 'order_abc123',
  amountPaise: 20370,
  currency: 'INR',
  expiresAt: new Date(Date.now() + 300000).toISOString(),
  environment: 'sandbox' as const,
};

test('every method pays the server order for the server amount', () => {
  const bank = customPayment(order, { kind: 'netbanking', bank: 'SBIN', name: 'SBI' }, 'a@example.test', '+910000000000');
  assert.deepEqual(bank.data, {
    order_id: 'order_abc123', amount: 20370, currency: 'INR', email: 'a@example.test',
    contact: '+910000000000', method: 'netbanking', bank: 'SBIN',
  });
  assert.equal(customPayment(order, { kind: 'upi', app: 'phonepe' }, '', '').app, 'phonepe');
  assert.equal(customPayment(order, { kind: 'wallet', wallet: 'mobikwik', name: 'MobiKwik' }, '', '').data.method, 'wallet');
});
test('an expired session is never paid', () => {
  const expired = { ...order, expiresAt: new Date(Date.now() - 1000).toISOString() };
  assert.throws(() => customPayment(expired, { kind: 'upi', app: 'gpay' }, '', ''), /expired/);
});
test('only UPI apps we list, whatever shape Razorpay replies with', () => {
  assert.deepEqual(installedApps(['paytm', 'gpay', 'unknown']), ['gpay', 'paytm']);
  assert.deepEqual(installedApps({ phonepe: true, gpay: false }), ['phonepe']);
  assert.deepEqual(installedApps(undefined), []);
});
test('a QR never outlives the stock reservation', () => {
  const at = (seconds: number) => ({ ...order, expiresAt: new Date(Date.now() + seconds * 1000).toISOString() });
  const qr = (seconds: number) => customPayment(at(seconds), { kind: 'upi_qr' }, '', '+910000000000').data as unknown as { upi: { qr: boolean; timeout: number } };
  assert.deepEqual(qr(1200).upi, { qr: true, timeout: 5 });
  assert.equal(qr(150).upi.timeout, 2);
  assert.throws(() => qr(40), /about to expire/);
});
test('only a UPI link for exactly this bill is drawn as a QR', () => {
  const event = (qr_url: string) => readUpiQr({ status: 'created', qr_url, expires_on: 5 }, 8370);
  assert.deepEqual(event('upi://pay?pa=x@bank&am=83.70&cu=INR'), { url: 'upi://pay?pa=x@bank&am=83.70&cu=INR', expiresAt: 5 });
  assert.equal(event('upi://pay?pa=x@bank&am=1.00&cu=INR'), null);
  assert.equal(event('upi://pay?pa=x@bank&am=83.70&cu=USD'), null);
  assert.equal(event('https://example.test/pay'), null);
  assert.equal(readUpiQr({ status: 'expired' }, 8370), 'expired');
});
test('a typed receipt email must be usable', () => {
  assert.equal(validEmail(' demo@example.test '), true);
  assert.equal(validEmail('demo@'), false);
  assert.equal(validEmail(`${'a'.repeat(250)}@b.co`), false);
});
test('simulated UPI results exist for test keys only', () => {
  const at = (keyId: string, environment: 'sandbox' | 'production') => ({ ...order, keyId, environment });
  const pay = (keyId: string, environment: 'sandbox' | 'production') =>
    customPayment(at(keyId, environment), { kind: 'upi_test', outcome: 'success' }, '', '+910000000000').data as unknown as { vpa: string };
  assert.equal(pay('rzp_test_abc', 'sandbox').vpa, 'success@razorpay');
  assert.throws(() => pay('rzp_live_abc', 'production'), /not available/);
  assert.equal(isTestOrder({ keyId: 'rzp_live_abc', environment: 'sandbox' }), false);
});

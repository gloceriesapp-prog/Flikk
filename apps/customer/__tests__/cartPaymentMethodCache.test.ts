import { cachedPaymentMethods, forgetPaymentMethods, rememberPaymentMethods } from '../src/screens/cart/payment/methodCache';

afterEach(() => forgetPaymentMethods());

it('returns the saved methods only for the same signed-in session', () => {
  rememberPaymentMethods({ token: 'a', method: 'upi' as never, apps: [] });
  expect(cachedPaymentMethods('a')?.method).toBe('upi');
  expect(cachedPaymentMethods('b')).toBeNull();
  expect(cachedPaymentMethods(null)).toBeNull();
});

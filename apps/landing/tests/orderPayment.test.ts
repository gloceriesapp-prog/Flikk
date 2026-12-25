import test from 'node:test';
import assert from 'node:assert/strict';
import { isUnpaid } from '../src/features/commerce/orderPayment';

test('a listed order without payment fields is not shown as unpaid', () => {
  assert.equal(isUnpaid({ status: 'placed' }), false);
});
test('cash and paid orders are not unpaid; an unpaid online order is', () => {
  assert.equal(isUnpaid({ status: 'placed', payment_method: 'cod' }), false);
  assert.equal(isUnpaid({ status: 'placed', payment_method: 'online', provider_payment_id: 'pay_1' }), false);
  assert.equal(isUnpaid({ status: 'placed', payment_method: 'online' }), true);
  assert.equal(isUnpaid({ status: 'cancelled', payment_method: 'online' }), false);
});
test('a trip is unpaid when any of its orders is', () => {
  const orders = [{ status: 'placed', payment_method: 'cod' }, { status: 'placed', payment_method: 'online' }];
  assert.equal(isUnpaid({ status: 'placed', orders }), true);
  assert.equal(isUnpaid({ status: 'placed', provider_payment_id: 'pay_1', orders }), false);
});

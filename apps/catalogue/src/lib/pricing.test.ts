import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customerUnitPrice, packPrice, parseAmount } from './pricing.ts';

test('final price = store price + our extra, capped at MRP, never below store price', () => {
  assert.equal(customerUnitPrice(90, 5, 100), 95);
  assert.equal(customerUnitPrice(90, 20, 100), 100);
  assert.equal(customerUnitPrice(110, 5, 100), 110); // store above MRP charged as is
  assert.equal(customerUnitPrice(90, 5, null), 95);
  assert.equal(customerUnitPrice(19.99, 0.015, null), 20.01);
});

test('pack line: store gets its price, we keep the rest, capped flagged', () => {
  assert.deepEqual(packPrice(90, 100, 5), { storePrice: 90, finalPrice: 95, mrp: 100, kept: 5, capped: false });
  assert.deepEqual(packPrice(90, 100, 20), { storePrice: 90, finalPrice: 100, mrp: 100, kept: 10, capped: true });
});

test('blank store price sells at MRP; nothing priced yet is null', () => {
  assert.deepEqual(packPrice(null, 50, null), { storePrice: 50, finalPrice: 50, mrp: 50, kept: 0, capped: false });
  assert.equal(packPrice(null, null, 5), null);
  assert.equal(packPrice(0, null, null), null);
});

test('form text parses to a number or null', () => {
  assert.equal(parseAmount(''), null);
  assert.equal(parseAmount('  '), null);
  assert.equal(parseAmount('abc'), null);
  assert.equal(parseAmount('12.5'), 12.5);
});

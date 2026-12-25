import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickCopy } from './managedCopy.js';

test('splits plain copy from settings that have their own editor', () => {
  const copy = { 'cart.title': 'Cart', 'home.slidingBanners.row-1': '{}', 'home.festivePanel.title': 'x' };
  assert.deepEqual(Object.keys(pickCopy(copy, false)), ['cart.title']);
  assert.deepEqual(Object.keys(pickCopy(copy, true)), ['home.slidingBanners.row-1', 'home.festivePanel.title']);
});

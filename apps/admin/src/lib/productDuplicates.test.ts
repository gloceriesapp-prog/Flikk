import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultTargets, isBlocked, isStoredPhoto, warningFor, type Match } from './productDuplicates';

const mine = { id: 'n', storeId: 'b', approvalStatus: 'pending' };
const match = (id: string, tier: Match['tier'], storeId = 'a', approvalStatus = 'approved'): Match => ({ tier, product: { id, storeId, approvalStatus } });

test('the same name approved in the same shop blocks approval', () => {
  assert.equal(isBlocked(mine, [match('o', 'same', 'b')]), true);
  assert.equal(warningFor(mine, [match('o', 'same', 'b')])?.text, 'Already in this shop');
  assert.equal(isBlocked(mine, [match('o', 'same', 'b', 'pending')]), false);
  assert.equal(warningFor(mine, [match('o', 'same', 'b', 'pending')])?.text, 'Listed twice in this shop');
});

test('other shops and near names only warn', () => {
  assert.equal(warningFor(mine, [match('o', 'same')])?.text, 'Already in another shop');
  assert.equal(warningFor(mine, [match('o', 'similar', 'b')])?.text, 'Similar name');
  assert.equal(warningFor(mine, [match('o', 'word')]), null);
  assert.equal(warningFor(mine, []), null);
});

test('only same-name listings are ticked by default, never the source', () => {
  const matches = [match('x', 'same'), match('y', 'same'), match('z', 'similar')];
  assert.deepEqual(defaultTargets(matches, 'x'), ['y']);
  assert.deepEqual(defaultTargets(matches, 'n'), ['x', 'y']);
});

test('only photos in our storage may be copied', () => {
  const bases = ['https://images.example.test/', undefined];
  assert.equal(isStoredPhoto('https://images.example.test/products/a.webp', bases), true);
  assert.equal(isStoredPhoto('https://images.example.test.evil.test/a.webp', bases), false);
  assert.equal(isStoredPhoto('https://evil.test/a.webp', bases), false);
});

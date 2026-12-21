import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planEdit, validateInput, type ReviewState } from './review.ts';

const live: ReviewState = {
  approval_status: 'approved', name: 'Toor Dal', image_url: 'a', extra_image_urls: ['b'],
  pending_changes: null, pending_image_url: null, pending_extra_image_urls: null,
};

test('live product: new name and photos are queued, not written', () => {
  const { live: w, queued } = planEdit(live, { name: 'Toor Dal 1kg', photos: ['c', 'b'] });
  assert.deepEqual(queued, ['name', 'photos']);
  assert.equal(w.name, undefined);
  assert.equal(w.image_url, undefined);
  assert.deepEqual(w.pending_changes, { name: 'Toor Dal 1kg' });
  assert.equal(w.pending_image_url, 'c');
  assert.deepEqual(w.pending_extra_image_urls, ['b']);
});

test('live product: unchanged name and photos queue nothing (price-only edit)', () => {
  assert.deepEqual(planEdit(live, { name: 'Toor Dal', photos: ['a', 'b'] }), { live: {}, queued: [] });
});

test('live product: sending the live values back withdraws queued changes, keeps a partner price edit', () => {
  const state = { ...live, pending_changes: { name: 'X', price: 10 }, pending_image_url: 'c', pending_extra_image_urls: [] };
  const { live: w, queued } = planEdit(state, { name: 'Toor Dal', photos: ['a', 'b'] });
  assert.deepEqual(queued, []);
  assert.deepEqual(w.pending_changes, { price: 10 });
  assert.equal(w.pending_image_url, null);
  assert.equal(w.pending_extra_image_urls, null);
});

test('pending product: edits apply directly; rejected goes back to pending', () => {
  const pending = planEdit({ ...live, approval_status: 'pending' }, { name: 'New', photos: ['x', 'y', 'z'] });
  assert.deepEqual(pending.live, { name: 'New', image_url: 'x', extra_image_urls: ['y', 'z'] });
  const rejected = planEdit({ ...live, approval_status: 'rejected' }, { name: 'New', photos: ['x'] });
  assert.equal(rejected.live.approval_status, 'pending');
});

test('validation: photos 1..5 from our store, MRP >= price', () => {
  const own = (u: string) => u.startsWith('https://img/');
  const base = { storeId: '11111111-1111-1111-1111-111111111111', categoryId: '22222222-2222-2222-2222-222222222222', name: 'Rice', packs: [{ quantity: 1, unitType: 'kg', price: 50, mrp: 60 }], photos: ['https://img/1'] };
  assert.equal(typeof validateInput(base, own), 'object');
  assert.match(validateInput({ ...base, photos: [] }, own) as string, /photos/);
  assert.match(validateInput({ ...base, photos: Array.from({ length: 6 }, (_, i) => `https://img/${i}`) }, own) as string, /photos/);
  assert.match(validateInput({ ...base, photos: ['https://evil/1'] }, own) as string, /this site/);
  assert.match(validateInput({ ...base, packs: [{ quantity: 1, unitType: 'kg', price: 50, mrp: 40 }] }, own) as string, /MRP/);
});

test('validation: several quantities, each size once', () => {
  const own = () => true;
  const base = { storeId: '11111111-1111-1111-1111-111111111111', categoryId: '22222222-2222-2222-2222-222222222222', name: 'Rice', photos: ['p'] };
  const two = validateInput({ ...base, packs: [{ quantity: 500, unitType: 'g', price: 30 }, { id: '33333333-3333-3333-3333-333333333333', quantity: 1, unitType: 'kg', price: 55, mrp: 60 }] }, own);
  assert.equal(typeof two, 'object');
  assert.deepEqual((two as { packs: { id: string | null }[] }).packs.map((p) => p.id), [null, '33333333-3333-3333-3333-333333333333']);
  assert.match(validateInput({ ...base, packs: [{ quantity: 1, unitType: 'kg', price: 5 }, { quantity: 1, unitType: 'kg', price: 6 }] }, own) as string, /once/);
  assert.match(validateInput({ ...base, packs: [] }, own) as string, /quantities/);
  assert.match(validateInput({ ...base, packs: [{ quantity: 1, unitType: 'kg', price: 5 }, { quantity: 0, unitType: 'g', price: 6 }] }, own) as string, /quantity 2/);
});

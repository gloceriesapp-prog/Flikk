import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AFFILIATE_CODE, canonicalPhone, clicksByDay, deliveredByCustomer, generateAffiliateCode, maskPhone, phoneVariants } from '../../../../packages/affiliate-rules/index.ts';

test('phones: every stored shape maps to one canonical number', () => {
  for (const raw of ['9876543210', '+91 98765 43210', '919876543210', '098-7654-3210'.slice(1)]) {
    assert.equal(canonicalPhone(raw), '+919876543210');
  }
  assert.equal(canonicalPhone('5876543210'), null); // not an Indian mobile
  assert.equal(canonicalPhone('12345'), null);
  assert.deepEqual(phoneVariants('+919876543210'), ['+919876543210', '919876543210', '9876543210']);
  assert.equal(maskPhone('+919876543210'), '98XXX XX210');
  assert.equal(maskPhone(null), '—');
});

test('codes use the sticker-safe alphabet', () => {
  for (let i = 0; i < 200; i++) assert.match(generateAffiliateCode(), AFFILIATE_CODE);
});

test('delivered totals: only orders after joining, summed in paise', () => {
  const joined = new Map([['u1', '2026-12-23T10:00:00.5+00:00'], ['u2', '2026-12-23T10:00:00+00:00']]);
  const totals = deliveredByCustomer([
    { customer_id: 'u1', total: '0.10', placed_at: '2026-12-23T10:05:00+00:00' },
    { customer_id: 'u1', total: 0.2, placed_at: '2026-12-23T11:00:00.123456+00:00' },
    { customer_id: 'u1', total: 999, placed_at: '2026-12-22T10:00:00+00:00' }, // before joining
    // Same second as joining, earlier instant: as strings ".1" < ".5" happens
    // to agree, but "10:00:00+00" vs "10:00:00.5+00" would not. Must be skipped.
    { customer_id: 'u1', total: 50, placed_at: '2026-12-23T10:00:00+00:00' },
    { customer_id: 'u2', total: 310, placed_at: '2026-12-23T10:00:00.000001+00:00' },
    { customer_id: 'stranger', total: 5, placed_at: '2026-12-24T00:00:00+00:00' },
  ], joined);
  assert.deepEqual(totals.get('u1'), { count: 2, amount: 0.3, last: '2026-12-23T11:00:00.123456+00:00' });
  assert.deepEqual(totals.get('u2'), { count: 1, amount: 310, last: '2026-12-23T10:00:00.000001+00:00' });
  assert.equal(totals.has('stranger'), false);
});

test('clicks per IST day, link and QR split', () => {
  const now = Date.parse('2026-12-23T12:00:00+05:30');
  const days = clicksByDay([
    { created_at: '2026-12-23T00:10:00+05:30', source: 'link' },
    { created_at: '2026-12-22T19:00:00Z', source: 'qr' }, // 00:30 IST on the 23rd
    { created_at: '2026-10-01T00:00:00Z', source: 'link' }, // older than 30 days
  ], now);
  assert.equal(days.length, 30);
  assert.deepEqual(days.at(-1), { day: '2026-12-23', link: 1, qr: 1 });
  assert.equal(days.reduce((s, d) => s + d.link + d.qr, 0), 2);
});

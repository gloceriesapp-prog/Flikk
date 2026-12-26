import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextChallenge, OTP_MAX_ATTEMPTS } from '../../../../packages/otp-window/otpWindow.js';
import { SEND_LIMITS } from './signInLimits.ts';
import { priceChange } from './priceLog.ts';

test('a resent code keeps the wrong guesses already used', () => {
  const started = '2026-12-26T10:00:00.000Z';
  const now = Date.parse(started) + 60_000;
  assert.deepEqual(nextChallenge({ attempts: 3, created_at: started }, now), { locked: false, attempts: 3, windowStart: started });
  const spent = nextChallenge({ attempts: OTP_MAX_ATTEMPTS, created_at: started }, now);
  assert.equal(spent.locked, true);
});

test('codes are capped per minute, hour and day', () => {
  assert.deepEqual(SEND_LIMITS.map((l) => `${l.window}:${l.limit}`), ['minute:3', 'hour:10', 'day:20']);
});

const pack = { unitType: 'g' as const, quantity: 500, price: 40, mrp: 50, markup: 2 };

test('a price, MRP, extra or pack change is reported with old and new', () => {
  assert.equal(priceChange([pack], [{ ...pack }]), null);
  for (const change of [{ price: 41 }, { mrp: null }, { markup: 3 }, { quantity: 1000 }]) {
    assert.deepEqual(priceChange([pack], [{ ...pack, ...change }]), { from: [pack], to: [{ ...pack, ...change }] });
  }
});

test('extra form fields and pack ids do not count as a change', () => {
  assert.equal(priceChange([pack], [{ ...pack, id: 'v1' } as typeof pack]), null);
});

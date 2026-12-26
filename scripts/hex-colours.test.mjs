import test from 'node:test';
import assert from 'node:assert/strict';
import { countColours, overBaseline } from './hex-colours.mjs';

test('counts colour literals, not ids or anchors', () => {
  assert.equal(countColours("color: '#FFF'; bg-[#101C10] '#A8D93A80' #f818"), 4);
  assert.equal(countColours('href="#faq-section" order #1234567 issue #12'), 0);
});
test('fails only when an app grows', () => {
  assert.deepEqual(overBaseline({ customer: 5 }, { customer: 5 }), []);
  assert.deepEqual(overBaseline({ customer: 4 }, { customer: 5 }), []);
  assert.match(overBaseline({ customer: 6 }, { customer: 5 })[0], /customer: 6/);
  assert.match(overBaseline({ newapp: 1 }, {})[0], /newapp/);
});

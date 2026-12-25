import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFestivePanel, writeFestivePanelToCopy } from './festivePanel.js';

test('saves cards, keeping heights in range', () => {
  const { copy } = writeFestivePanelToCopy({ keep: 'x' }, { enabled: true, title: 'Hello', cardHeight: 9999, cards: [{ title: 'Deals', targetType: 'deal_zone' }] });
  assert.equal(copy.keep, 'x');
  const panel = readFestivePanel(copy);
  assert.equal(panel.enabled, true);
  assert.equal(panel.cardHeight, 130);
  assert.equal(panel.bannerHeight, 64);
  assert.equal(panel.cards[0].targetType, 'deal_zone');
});

test('stays off when empty and refuses cards with nowhere to go', () => {
  assert.equal(readFestivePanel({ 'home.festivePanel.enabled': 'true' }).enabled, false);
  assert.throws(() => writeFestivePanelToCopy({}, { cards: [{ title: 'Bakery', targetType: 'category' }] }), /where/);
  assert.throws(() => writeFestivePanelToCopy({}, { cards: [{ title: '' }] }), /title/);
});

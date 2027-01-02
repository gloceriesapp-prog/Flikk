import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCampaigns, writeCampaignsToCopy } from './campaignCards.js';

const tile = { title: 'Snacks', imageUrl: 'https://img.test/s.png', targetType: 'search' };
const card = (extra = {}) => ({ headerImageUrl: 'https://img.test/h.png', targetType: 'deal_zone', tiles: [tile, tile, tile], ...extra });

test('saves and reads complete cards, keeping other copy and the seconds in range', () => {
  const { copy } = writeCampaignsToCopy({ keep: 'x' }, { enabled: true, seconds: 99, cards: [card({ cardColor: '#abcdef' })] });
  assert.equal(copy.keep, 'x');
  const saved = readCampaigns(copy);
  assert.equal(saved.enabled, true);
  assert.equal(saved.seconds, 10);
  assert.equal(saved.showWhen, 'always');
  assert.equal(saved.cards[0].cardColor, '#ABCDEF');
  assert.equal(saved.cards[0].tiles.length, 3);
});

test('refuses incomplete cards and unreadable colour mixes', () => {
  const save = (cards) => writeCampaignsToCopy({}, { enabled: true, cards });
  assert.throws(() => save([]), /Add a campaign card/);
  assert.throws(() => save([card({ headerImageUrl: '' })]), /header picture/);
  assert.throws(() => save([card({ tiles: [tile] })]), /3 or 6/);
  assert.throws(() => save([card({ tiles: [tile, tile, { ...tile, imageUrl: '' }] })]), /tile 3 needs a picture/);
  assert.throws(() => save([card({ tiles: [tile, tile, { ...tile, targetType: 'category' }] })]), /where/);
  assert.throws(() => save([card({ headerColor: '#FFFFFF' }), card({ headerColor: '#000000' })]), /all light or all dark/);
});

test('stays off with nothing to show and skips a broken saved card', () => {
  assert.equal(readCampaigns({ 'home.campaigns.enabled': 'true' }).enabled, false);
  const saved = readCampaigns({ 'home.campaigns.enabled': 'true', 'home.campaigns.cards': JSON.stringify([card({ tiles: [] }), card()]) });
  assert.equal(saved.cards.length, 1);
});

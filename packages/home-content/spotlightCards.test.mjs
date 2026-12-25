import { twoLineTitle } from './spotlightCards.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_SPOTLIGHT_CARDS,
  readSpotlightCards,
  validateSpotlightCardsConfig,
  writeSpotlightCardsToCopy,
} from './spotlightCards.js';

const CAT_ID = '11111111-2222-3333-4444-555555555555';

test('unconfigured copy returns configured=false, enabled=true, empty cards', () => {
  const result = readSpotlightCards({ 'home.search.placeholder': 'Search milk' });
  assert.deepEqual(result, { configured: false, enabled: true, heading: '', cards: [] });
});

test('round-trips spotlight cards while preserving unrelated copy keys', () => {
  const base = {
    'home.welcome.label': 'Welcome',
    'home.spotlightCards.9.title': 'Stale Card',
  };
  const { copy, config } = writeSpotlightCardsToCopy(base, {
    enabled: true,
    cards: [
      {
        id: 'sun-care',
        title: 'Sun Protection 101',
        imageUrl: 'https://images.gloceries.com/banners/sun.webp',
        bgFrom: '#ffd131',
        bgTo: '#ffb400',
        textTheme: 'dark',
        imageFit: 'contain',
        showOverlay: true,
        targetType: 'category',
        targetId: CAT_ID,
        targetLabel: 'Sun Care',
        enabled: true,
      },
      {
        id: 'deals',
        title: 'Flash Deals',
        imageUrl: 'https://images.gloceries.com/banners/deals.webp',
        bgFrom: '#002F6C',
        bgTo: '#0A5EB0',
        textTheme: 'light',
        imageFit: 'cover',
        showOverlay: false,
        targetType: 'deal_zone',
        enabled: false,
      },
    ],
  });

  assert.equal(copy['home.welcome.label'], 'Welcome');
  assert.equal(copy['home.spotlightCards.9.title'], undefined);
  assert.equal(config.cards[0].bgFrom, '#FFD131');

  const decoded = readSpotlightCards(copy);
  assert.equal(decoded.configured, true);
  assert.equal(decoded.enabled, true);
  assert.equal(decoded.cards.length, 2);
  assert.equal(decoded.cards[0].targetId, CAT_ID);
  assert.equal(decoded.cards[1].showOverlay, false);
  assert.equal(decoded.cards[1].enabled, false);
});

test('rejects non-https images, invalid hex colors, missing category UUID, and excess cards', () => {
  assert.throws(() =>
    validateSpotlightCardsConfig({
      enabled: true,
      cards: [{ title: 'Bad', imageUrl: 'http://example.com/a.png', targetType: 'deal_zone' }],
    }),
  );
  assert.throws(() =>
    validateSpotlightCardsConfig({
      enabled: true,
      cards: [{ title: 'Bad', imageUrl: 'https://example.com/a.png', bgFrom: 'yellow', targetType: 'deal_zone' }],
    }),
  );
  assert.throws(() =>
    validateSpotlightCardsConfig({
      enabled: true,
      cards: [{ title: 'Bad', imageUrl: 'https://example.com/a.png', targetType: 'category', targetId: 'not-a-uuid' }],
    }),
  );
  const tooMany = Array.from({ length: MAX_SPOTLIGHT_CARDS + 1 }, (_, i) => ({
    title: `Card ${i}`,
    imageUrl: 'https://example.com/a.png',
    targetType: 'deal_zone',
  }));
  assert.throws(() => validateSpotlightCardsConfig({ enabled: true, cards: tooMany }));
});

test('keeps the row heading and the new destinations, and refuses a missing target', () => {
  const base = { title: 'Card', imageUrl: 'https://example.com/a.png' };
  const uuid = '11111111-1111-4111-8111-111111111111';
  const { copy } = writeSpotlightCardsToCopy({}, { heading: ' Shop  by store ', cards: [
    { ...base, targetType: 'home_tab', targetId: 'meat' },
    { ...base, targetType: 'subcategory', targetId: uuid, targetParentId: uuid },
    { ...base, targetType: 'home_section', targetId: 'custom-abc123' },
  ] });
  const state = readSpotlightCards(copy);
  assert.equal(state.heading, 'Shop by store');
  assert.deepEqual(state.cards.map((c) => [c.targetType, c.targetId]), [['home_tab', 'meat'], ['subcategory', uuid], ['home_section', 'custom-abc123']]);
  assert.throws(() => writeSpotlightCardsToCopy({}, { cards: [{ ...base, targetType: 'subcategory', targetId: uuid }] }), /subcategory/);
});

test('splits a card title over two balanced lines', () => {
  assert.equal(twoLineTitle('NIVEA essentials'), 'NIVEA\nessentials');
  assert.equal(twoLineTitle('For happy tails'), 'For happy\ntails');
  assert.equal(twoLineTitle('Meat & fish'), 'Meat &\nfish');
  assert.equal(twoLineTitle('Snacks'), 'Snacks');
});

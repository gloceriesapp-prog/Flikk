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
  assert.deepEqual(result, { configured: false, enabled: true, cards: [] });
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

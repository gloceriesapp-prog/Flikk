import { resolveSpotlightCardItems } from '../src/screens/home/category-cards/categoryCards';

const CAT_ID = '11111111-2222-3333-4444-555555555555';

it('shows no cards until admin saves some', () => {
  expect(resolveSpotlightCardItems({})).toEqual([]);
  expect(resolveSpotlightCardItems(undefined)).toEqual([]);
});

it('uses enabled admin spotlight cards and respects explicit disable', () => {
  const copy = {
    'home.spotlightCards.enabled': 'true',
    'home.spotlightCards.count': '2',
    'home.spotlightCards.0.id': 'deals',
    'home.spotlightCards.0.title': 'Daily Deals',
    'home.spotlightCards.0.imageUrl': 'https://images.gloceries.com/banners/deals.webp',
    'home.spotlightCards.0.bgFrom': '#002F6C',
    'home.spotlightCards.0.bgTo': '#0A5EB0',
    'home.spotlightCards.0.textTheme': 'light',
    'home.spotlightCards.0.imageFit': 'cover',
    'home.spotlightCards.0.showOverlay': 'true',
    'home.spotlightCards.0.targetType': 'deal_zone',
    'home.spotlightCards.0.enabled': 'true',
    'home.spotlightCards.1.id': 'hidden',
    'home.spotlightCards.1.title': 'Hidden',
    'home.spotlightCards.1.imageUrl': 'https://images.gloceries.com/banners/h.webp',
    'home.spotlightCards.1.targetType': 'category',
    'home.spotlightCards.1.targetId': CAT_ID,
    'home.spotlightCards.1.enabled': 'false',
  };
  const items = resolveSpotlightCardItems(copy);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    id: 'deals',
    name: 'Daily Deals',
    targetType: 'deal_zone',
    imageFit: 'cover',
    textTheme: 'light',
  });

  expect(resolveSpotlightCardItems({ ...copy, 'home.spotlightCards.enabled': 'false' })).toEqual([]);
});

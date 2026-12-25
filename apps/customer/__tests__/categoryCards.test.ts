import { categoryCardItems, resolveSpotlightCardItems } from '../src/screens/home/category-cards/categoryCards';

const section = (id: string, categories: { id: string; name: string; imageUrl?: string; showOnHome?: boolean }[], showOnHome = true) =>
  ({ id, name: id, showOnHome, categories: categories.map((category) => ({ showOnHome: true, ...category })) }) as never;

const CAT_ID = '11111111-2222-3333-4444-555555555555';

it('lists Home categories with a photo once per name, in admin order', () => {
  const items = categoryCardItems([
    section('fresh', [{ id: 'a', name: 'Fruits & Vegetables', imageUrl: 'https://x/a.webp' }, { id: 'b', name: 'Bakery' }]),
    section('grocery', [{ id: 'c', name: 'fruits & vegetables ', imageUrl: 'https://x/c.webp' }, { id: 'd', name: 'Oils & Ghee', imageUrl: 'https://x/d.webp', showOnHome: false }, { id: 'e', name: 'Spices', imageUrl: 'https://x/e.webp' }]),
    section('hidden', [{ id: 'f', name: 'Toys', imageUrl: 'https://x/f.webp' }], false),
  ]);
  expect(items.map((item) => item.id)).toEqual(['a', 'e']);
});

it('caps the row at ten cards and handles no data', () => {
  expect(categoryCardItems(undefined)).toEqual([]);
  const many = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}`, name: `Cat ${i}`, imageUrl: `https://x/${i}.webp` }));
  expect(categoryCardItems([section('s', many)])).toHaveLength(10);
});

it('falls back to live categories when spotlight cards are not configured', () => {
  const items = resolveSpotlightCardItems({}, [
    section('fresh', [{ id: 'a', name: 'Fruits', imageUrl: 'https://x/a.webp' }]),
  ]);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ id: 'a', name: 'Fruits', targetType: 'category', targetId: 'a', imageFit: 'contain' });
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
  const items = resolveSpotlightCardItems(copy, []);
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({
    id: 'deals',
    name: 'Daily Deals',
    targetType: 'deal_zone',
    imageFit: 'cover',
    textTheme: 'light',
  });

  expect(resolveSpotlightCardItems({ ...copy, 'home.spotlightCards.enabled': 'false' }, [
    section('fresh', [{ id: 'a', name: 'Fruits', imageUrl: 'https://x/a.webp' }]),
  ])).toEqual([]);
});

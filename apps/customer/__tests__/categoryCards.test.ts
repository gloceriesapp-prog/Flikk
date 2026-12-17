import { categoryCardItems } from '../src/screens/home/category-cards/categoryCards';

const section = (id: string, categories: { id: string; name: string; imageUrl?: string; showOnHome?: boolean }[], showOnHome = true) =>
  ({ id, name: id, showOnHome, categories: categories.map(category => ({ showOnHome: true, ...category })) }) as never;

it('lists Home categories with a photo once per name, in admin order', () => {
  const items = categoryCardItems([
    section('fresh', [{ id: 'a', name: 'Fruits & Vegetables', imageUrl: 'https://x/a.webp' }, { id: 'b', name: 'Bakery' }]),
    section('grocery', [{ id: 'c', name: 'fruits & vegetables ', imageUrl: 'https://x/c.webp' }, { id: 'd', name: 'Oils & Ghee', imageUrl: 'https://x/d.webp', showOnHome: false }, { id: 'e', name: 'Spices', imageUrl: 'https://x/e.webp' }]),
    section('hidden', [{ id: 'f', name: 'Toys', imageUrl: 'https://x/f.webp' }], false),
  ]);
  expect(items.map(item => item.id)).toEqual(['a', 'e']);
});

it('caps the row at ten cards and handles no data', () => {
  expect(categoryCardItems(undefined)).toEqual([]);
  const many = Array.from({ length: 14 }, (_, i) => ({ id: `c${i}`, name: `Cat ${i}`, imageUrl: `https://x/${i}.webp` }));
  expect(categoryCardItems([section('s', many)])).toHaveLength(10);
});

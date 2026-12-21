import { groceryCard, groceryCategories } from '../src/screens/home/groceries/shop-by-category/groceryPages';

const sections = [
  { id: 'f', name: 'Fresh', showOnHome: true, categories: [{ id: 'fv', name: 'Fruits & Veg', showOnHome: true }] },
  { id: 'k', name: 'Kitchen Staples', showOnHome: true, categories: [
    { id: 'rice', name: 'Rice, Atta & Dal', imageUrl: 'rice.png', showOnHome: true },
    { id: 'hidden', name: 'Hidden', showOnHome: false },
  ] },
  { id: 'p', name: 'Personal Care', showOnHome: false, categories: [{ id: 'soap', name: 'Soap', showOnHome: true }] },
];

describe('Home grocery category cards', () => {
  it('lists the shown categories outside Fresh', () => {
    expect(groceryCategories(sections).map(category => category.id)).toEqual(['rice']);
    expect(groceryCategories(undefined)).toEqual([]);
  });

  it('counts the delivery area when the server sends counts', () => {
    const rice = groceryCategories(sections)[0]!;
    expect(groceryCard(rice, undefined)).toEqual({ id: 'rice', title: 'Rice, Atta & Dal', imageUrl: 'rice.png' });
    expect(groceryCard(rice, [
      { id: 'a', label: 'Rice', itemCount: 0, pageLabel: 'Rice & Dal' },
      { id: 'b', label: 'Dals', itemCount: 7, imageUrl: 'dal.png' },
    ])).toEqual({ id: 'rice', title: 'Rice & Dal', count: 7, imageUrl: 'rice.png' });
    expect(groceryCard(rice, []).count).toBe(0);
  });

  it('still shows a category when the server sends no counts (older backend)', () => {
    const rice = groceryCategories(sections)[0]!;
    expect(groceryCard(rice, [{ id: 'a', label: 'Rice' }]).count).toBeUndefined();
  });
});

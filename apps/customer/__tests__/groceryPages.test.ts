import { GROCERY_PAGES, groceryCard } from '../src/screens/home/groceries/shop-by-category/groceryPages';

describe('Home grocery category cards', () => {
  it('covers the catalogue pages outside Fresh', () => {
    expect(GROCERY_PAGES.map(page => page.name)).toEqual(['Rice, Atta & Dal', 'Oil & Masala', 'Cooking Needs', 'Breakfast', 'Tea & Coffee']);
  });

  it('sums the page count and prefers admin names and artwork', () => {
    const page = GROCERY_PAGES[0]!;
    expect(groceryCard(page, undefined)).toEqual({ id: page.id, title: 'Rice, Atta & Dal' });
    expect(groceryCard(page, [
      { id: 'a', label: 'Rice', itemCount: 0, imageUrl: 'rice.png', pageLabel: 'Rice & Dal' },
      { id: 'b', label: 'Dals', itemCount: 7, imageUrl: 'dal.png' },
    ])).toEqual({ id: page.id, title: 'Rice & Dal', count: 7, imageUrl: 'dal.png' });
    expect(groceryCard(page, [{ id: 'a', label: 'Rice', itemCount: 3, pageImageUrl: 'page.png' }]).imageUrl).toBe('page.png');
    expect(groceryCard(page, []).count).toBe(0);
  });
});

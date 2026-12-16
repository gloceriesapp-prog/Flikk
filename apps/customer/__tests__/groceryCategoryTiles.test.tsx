import { fireEvent, render } from '@testing-library/react-native';
import { CARD_THEMES, GroceryCategoryCards } from '../src/screens/home/groceries/shop-by-category/GroceryCategoryCards';
import { createItem } from '../src/screens/home/content/contracts';
import { categoryTileProducts } from '../src/screens/home/content/categoryTileProducts';
import type { ApiProduct } from '../src/api/products';
jest.mock('../src/components/AppImage', () => ({ AppImage: (props: unknown) => {
  const { View } = jest.requireActual('react-native');
  return <View {...props as object} testID="category-artwork" />;
} }));

it('shows every category as a horizontal card, cycling colours, and opens the tapped one', async () => {
  const items = Array.from({ length: 5 }, (_, i) => createItem(`tile-${i}`, i === 0 ? 'Rice & Atta' : `Tile ${i}`));
  const onOpen = jest.fn();
  const view = await render(<GroceryCategoryCards items={items} imageForItem={item => item.id === 'tile-0' ? 'https://images.gloceries.com/rice.png' : undefined} onOpen={onOpen} />);
  const cards = view.getAllByTestId('grocery-category-card');
  expect(cards).toHaveLength(5);
  expect(cards[4]!.props.style).toMatchObject({ borderColor: CARD_THEMES[0].ring });
  const art = view.getAllByTestId('category-artwork');
  expect(art[0]!.props.source.uri).toBe('https://images.gloceries.com/rice.png');
  expect(art[1]!.props.source.uri).toContain('picsum.photos/seed/tile-1');
  await fireEvent.press(view.getByRole('button', { name: 'Shop Rice & Atta' }));
  expect(onOpen).toHaveBeenCalledWith(items[0]);
});
it('matches chosen catalogue scope rather than the custom title and never leaks unrelated products', () => {
  const products = [
    { id: 'r', name: 'Rice', sub_category_id: 'rice', category: 'Grains' },
    { id: 'a', name: 'Atta', sub_category_id: 'atta', category: 'Flour' },
    { id: 'j', name: 'Rice brand juice', sub_category_id: 'juice', category: 'Drinks' },
  ] as unknown as ApiProduct[];
  const tile = createItem('custom', 'Pantry favourites');
  tile.selection.categoryIds = ['rice', 'atta'];
  expect(categoryTileProducts(products, [tile]).map(p => p.id)).toEqual(['r', 'a']);
  tile.selection = { ...tile.selection, mode: 'manual', productIds: ['j'], categoryIds: [] };
  expect(categoryTileProducts(products, [tile]).map(p => p.id)).toEqual(['j']);
  tile.selection.productIds = [];
  expect(categoryTileProducts(products, [tile])).toEqual([]);
  tile.selection.mode = 'automatic';
  expect(categoryTileProducts(products, [tile])).toEqual([]);
});

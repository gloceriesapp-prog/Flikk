jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import {parivarProducts} from '../test-fixtures/parivar';
import { fireEvent, render, renderHook, within } from '@testing-library/react-native';
import { SweetsTabContent, useSweetsSectionItems } from '../src/screens/home/sweets/SweetsTabContent';
import { matchesSweetsCategory } from '../src/screens/home/sweets/sweetsCategories';

const mockInventory = {
  hasLocation: true,
  isLoading: false,
  isError: false,
  retry: jest.fn(),
  visibleProducts: parivarProducts,
};
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('../src/screens/home/sweets/catalogue/useSweetsCatalogue', () => ({
  useSweetsCatalogue: () => mockInventory,
}));
jest.mock('../src/screens/home/groceries/selectBalancedProducts', () => ({
  selectBalancedProducts: (products: unknown) => products,
}));
jest.mock('../src/api/products', () => ({ mapApiProduct: (product: unknown) => product }));
jest.mock('../src/screens/home/products/ProductCard', () => ({
  ProductCard: ({ product }: { product: { id: string; name: string } }) => {
    const { Text } = jest.requireActual('react-native');
    return <Text testID={`sweets-product-${product.id}`}>{product.name}</Text>;
  },
}));
jest.mock('../src/components/BrandFooter', () => ({
  BrandFooter: () => {
    const { View } = jest.requireActual('react-native');
    return <View testID="sweets-brand-footer" />;
  },
}));
jest.mock('../src/components/AppImage', () => ({
  AppImage: jest.requireActual('react-native').Image,
}));

beforeEach(() => {
  mockInventory.hasLocation = true;
});

it('renders the temporary banner and six boxed categories in three columns before real products', async () => {
  const view = await render(<SweetsTabContent />);
  expect(view.getByTestId('sweets-welcome-banner')).toBeTruthy();
  expect(view.getByTestId('sweets-welcome-ribbon')).toBeTruthy();
  expect(view.getByText('Parivar Sweets, now in minutes')).toBeTruthy();
  expect(view.getByText('Fresh mithai, made today')).toBeTruthy();
  expect(within(view.getByTestId('sweets-categories')).getAllByRole('tab')).toHaveLength(6);
  for (const name of ['Kaju', 'Mysore Pak', 'Laddu', 'Bengali', 'Jalebi', 'Burfi & Peda'])
    expect(within(view.getByTestId('sweets-categories')).getByRole('tab', { name })).toBeTruthy();
  expect(stockCards(view)).toHaveLength(7);
  for (const tile of view.getAllByTestId(/^sweet-category-tile-/))
    expect(tile.props.style.width).toBe('33.333333%');
});
it('filters real stock locally and restores all sweets when the selected category is tapped again', async () => {
  const view = await render(<SweetsTabContent />);
  await fireEvent.press(view.getByRole('tab', { name: 'Kaju' }));
  expect(stockCards(view)).toHaveLength(1);
  expect(stockCards(view)[0].props.testID).toBe('sweets-product-kaju');
  expect(view.getByRole('tab', { name: 'Kaju' }).props.accessibilityState.selected).toBe(true);
  await fireEvent.press(view.getByRole('tab', { name: 'Kaju' }));
  expect(stockCards(view)).toHaveLength(7);
});
it('keeps banner and categories visible before location is selected without inventing stock', async () => {
  mockInventory.hasLocation = false;
  const view = await render(<SweetsTabContent />);
  expect(view.getByTestId('sweets-welcome-banner')).toBeTruthy();
  expect(within(view.getByTestId('sweets-categories')).getAllByRole('tab')).toHaveLength(6);
  expect(stockCards(view)).toHaveLength(0);
});
it('can replace the temporary banner with the existing Admin image', async () => {
  const view = await render(
    <SweetsTabContent bannerImageUrl="https://images.gloceries.com/sweets.webp" />,
  );
  expect(view.getByLabelText('Sweets').props.source).toEqual({
    uri: 'https://images.gloceries.com/sweets.webp',
  });
});
it.each([
  ['kaju', 'Cashew Katli', true],
  ['mysore-pak', 'Mysore Pak', true],
  ['laddu', 'Motichoor Laddoo', true],
  ['bengali', 'Rasmalai', true],
  ['burfi-peda', 'Chocolate Barfi', true],
  ['burfi-peda', 'Milk Peda', true],
  ['kaju', 'Mysore Pak', false],
  ['jalebi', 'Jahangir', true],
  ['jalebi', 'Jalebi', true],
] as const)('matches %s to %s', (category, name, expected) => {
  expect(matchesSweetsCategory(category, name)).toBe(expected);
});

it('changes only the four-tab block, preserving every other section and the catalogue filter', async () => {
  const view = await render(<SweetsTabContent />);
  const block = within(view.getByTestId('sweets-collection-section'));
  const preserved = ['sweets-kaju-royale', 'sweet-favourites-section', 'sweets-jalebi-junction', 'sweets-laddu-favourites', 'sweets-kolkata-cooler', 'sweets-crunch-corner', 'sweets-burfi-box', 'sweets-top-five', 'sweets-brand-footer'];
  const original = preserved.map(id => view.getByTestId(id));
  await fireEvent.press(view.getByRole('tab', { name: 'Kaju' }));
  expect(stockCards(view)).toHaveLength(1);
  await fireEvent.press(block.getByRole('tab', { name: 'Bengali' }));
  expect(block.getByText('Rasgulla')).toBeTruthy();
  expect(block.getAllByTestId(/^sweets-collection-product-(?!rail$)/)).toHaveLength(2);
  expect(stockCards(view)).toHaveLength(1);
  for (const [index,id] of preserved.entries()) expect(view.getByTestId(id)).toBe(original[index]);
  await fireEvent.press(block.getByRole('tab', { name: 'Namkeen' }));
  expect(block.getByText('Kara Boondi')).toBeTruthy();
  for (const [index,id] of preserved.entries()) expect(view.getByTestId(id)).toBe(original[index]);
  await fireEvent.press(block.getByRole('tab', { name: 'Parivar Picks' }));
  expect(block.getByText('Special Mysore Pak')).toBeTruthy();
});

it('exposes separate virtualized sections with the uploaded image and footer last', async () => {
  const { result } = await renderHook(() => useSweetsSectionItems({ bannerImageUrl: 'https://images.gloceries.com/sweets.webp' }));
  expect(result.current).toHaveLength(17);
  expect(new Set(result.current.map(item => item.key)).size).toBe(17);
  expect(result.current[0].key).toBe('sweets-welcome');
  expect(result.current[0].getImageUrls?.()).toContain('https://images.gloceries.com/sweets.webp');
  expect(result.current.at(-1)?.key).toBe('sweets-brand-footer');
});

function stockCards(view: Awaited<ReturnType<typeof render>>) {
 return view.queryAllByTestId(/^sweets-stock-row-/).flatMap(row => within(row).queryAllByTestId(/^sweets-product-/));
}

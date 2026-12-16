import { SweetsCatalogueContext } from '../src/screens/home/sweets/catalogue/SweetsCatalogue';
import {parivarProducts} from '../test-fixtures/parivar';
import { fireEvent, render } from '@testing-library/react-native';
import { SweetFavouritesSection } from '../src/screens/home/sweets/sweet-favourites/SweetFavouritesSection';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/screens/home/products/ProductCard', () => ({ ProductCard: () => null }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));

it('shows the shared image/title/subtitle/action header and exactly six cards in three columns', async () => {
  const view = await render(<SweetsCatalogueContext.Provider value={parivarProducts}><SweetFavouritesSection /></SweetsCatalogueContext.Provider>);
  expect(view.getByText('Sweet Favourites')).toBeTruthy();
  expect(view.getByText('Little treats for every celebration')).toBeTruthy();
  expect(view.getByRole('button', { name: 'See all' })).toBeTruthy();
  const cards = view.getAllByTestId(/^sweet-favourite-/);
  expect(cards).toHaveLength(6);
  for (const card of cards) expect(card.props.style.width).toBe(cards[0].props.style.width);
  expect(typeof cards[0].props.style.width).toBe('number');
  expect(view.queryAllByRole('button', { name: /sample product, not available to order/ })).toHaveLength(0);
});
it('opens the complete real catalogue with extra products beyond the six-card preview', async () => {
  const view = await render(<SweetsCatalogueContext.Provider value={parivarProducts}><SweetFavouritesSection /></SweetsCatalogueContext.Provider>);
  await fireEvent.press(view.getByRole('button', { name: 'See all' }));
  expect(mockNavigate).toHaveBeenCalledWith('HomeSectionCollection', expect.objectContaining({ products: parivarProducts }));
});
it('hides See all when the real catalogue fits in the six-card preview', async () => {
  const view = await render(<SweetsCatalogueContext.Provider value={parivarProducts.slice(0,6)}><SweetFavouritesSection /></SweetsCatalogueContext.Provider>);
  expect(view.queryByRole('button', { name: 'See all' })).toBeNull();
});

import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TopFiveSection } from '../src/screens/home/sweets/top-five/TopFiveSection';
import { SweetsCatalogueContext } from '../src/screens/home/sweets/catalogue/SweetsCatalogue';
import type { Product } from '../src/screens/home/products/types';
import { useCartStore } from '../src/store/useCartStore';
import { parivarProducts } from '../test-fixtures/parivar';

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));

const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false, gcTime: Infinity } } });
const screen = (products: readonly Product[]) => <QueryClientProvider client={client}>
  <SweetsCatalogueContext.Provider value={products}><TopFiveSection /></SweetsCatalogueContext.Provider>
</QueryClientProvider>;
beforeEach(() => useCartStore.setState(useCartStore.getInitialState(), true));

it('keeps the white shelf and heading, without invented products', async () => {
  const view = await render(screen([]));
  expect(view.getByTestId('sweets-top-five').props.style.backgroundColor).toBe('#FFFFFF');
  expect(view.queryByRole('button', { name: /to cart$/ })).toBeNull();
});

it('adds the real product, store, pack and price from the main card', async () => {
  const product = { ...parivarProducts[0], isAvailable: true, availableQuantity: 2 };
  const view = await render(screen([product]));
  await fireEvent.press(view.getByRole('button', { name: `Add ${product.name} to cart` }));
  expect(useCartStore.getState().items).toEqual([expect.objectContaining({ productId: 'mysore', variantId: 'pack-mysore', storeId: 'shop', price: 820 })]);
  expect(view.getByRole('button', { name: `Increase quantity of ${product.name}` })).toBeTruthy();
});

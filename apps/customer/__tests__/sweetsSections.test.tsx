import type { ReactElement } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCartStore } from '../src/store/useCartStore';
import manifest from '../../../packages/parivar-catalogue/products.json';
import { SweetsCatalogueContext } from '../src/screens/home/sweets/catalogue/SweetsCatalogue';
import { selectSweetsShelf, type SweetsShelf } from '../src/screens/home/sweets/catalogue/shelves';
import type { Product } from '../src/screens/home/products/types';
import { BurfiBoxSection } from '../src/screens/home/sweets/burfi-box/BurfiBoxSection';
import { CrunchCornerSection } from '../src/screens/home/sweets/crunch-corner/CrunchCornerSection';
import { packetPath } from '../src/screens/home/sweets/crunch-corner/CrunchArtwork';
import { JalebiJunctionSection } from '../src/screens/home/sweets/jalebi-junction/JalebiJunctionSection';
import { KajuRoyaleSection } from '../src/screens/home/sweets/kaju-royale/KajuRoyaleSection';
import { KolkataCoolerSection } from '../src/screens/home/sweets/kolkata-cooler/KolkataCoolerSection';
import { LadduFavouritesSection } from '../src/screens/home/sweets/laddu-favourites/LadduFavouritesSection';

const client = new QueryClient({ defaultOptions: { queries: { retry: false, enabled: false, gcTime: Infinity } } });
const wrap = (node: ReactElement) => <QueryClientProvider client={client}>{node}</QueryClientProvider>;
beforeEach(() => useCartStore.setState(useCartStore.getInitialState(), true));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));

// The sweets sections show the live Parivar catalogue (shelves.ts picks each
// shelf from products.json). They never fall back to design samples: an empty
// catalogue shows no cards and no prices.
const catalogue = (manifest as { name: string; productId: string }[]).map((row, i) => ({
  id: row.productId, name: row.name, price: 100 + i, weight: '1 kg', isAvailable: true,
  storeId: 'parivar', storeName: 'Parivar', defaultVariantId: `v-${row.productId}`,
})) as unknown as Product[];

const SECTIONS: [string, SweetsShelf, () => ReactElement, string][] = [
  ['The Burfi Box', 'burfi', () => <BurfiBoxSection />, 'Pick a square, any square'],
  ['Crunch Corner', 'namkeen', () => <CrunchCornerSection />, 'Because sweet needs salty'],
  ['Jalebi Junction', 'jalebi', () => <JalebiJunctionSection />, 'Crisp, golden, dripping syrup'],
  ['Kaju Royale', 'kaju', () => <KajuRoyaleSection />, 'Cashew classics, handmade'],
  ['Kolkata Cooler', 'bengali', () => <KolkataCoolerSection />, 'Soft, spongy, served chilled'],
  ['Laddu Favourites', 'laddu', () => <LadduFavouritesSection />, 'Little rounds of happiness'],
];

describe.each(SECTIONS)('%s', (title, shelf, section, subtitle) => {
  // Few enough that no "See all" collection button is needed.
  const products = selectSweetsShelf(catalogue, shelf, 3);

  it('shows its heading and no made-up products without a catalogue', async () => {
    const view = await render(wrap(section()));
    expect(view.getByText(title)).toBeTruthy();
    expect(view.getByText(subtitle)).toBeTruthy();
    expect(view.queryByRole('button', { name: /to cart$/ })).toBeNull();
  });

  it('shows real catalogue products on the main card, where + becomes the stepper', async () => {
    expect(products.length).toBeGreaterThan(0);
    const view = await render(wrap(<SweetsCatalogueContext.Provider value={products}>{section()}</SweetsCatalogueContext.Provider>));
    for (const product of products) expect(view.getAllByText(product.name).length).toBeGreaterThan(0);
    const [first] = products;
    await fireEvent.press(view.getByRole('button', { name: `Add ${first.name} to cart` }));
    expect(view.getByRole('button', { name: `Increase quantity of ${first.name}` })).toBeTruthy();
    expect(useCartStore.getState().items).toEqual([expect.objectContaining({ productId: first.id, variantId: first.defaultVariantId, price: first.price })]);
  });
});

it.each([135, 188])('draws a closed crunch packet outline at %sdp', (width) => {
  const path = packetPath(width, 260);
  expect(path).toContain(`L${width} 0V242`);
  expect(path).toMatch(/Z$/);
  expect(path).not.toMatch(/NaN|undefined/);
});

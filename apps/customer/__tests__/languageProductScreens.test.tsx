import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProductCardView } from '../src/screens/home/products/ProductCardView';
import type { Product } from '../src/screens/home/products/types';
import { useLanguageStore } from '../src/features/language/store';
import { configureContentTranslations, requestContent } from '../src/features/language/content/cache';

jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/screens/home/products/image-area/NotchedProductGallery', () => ({ NotchedProductGallery: () => null }));

const product = { id: 'tomato-1', name: 'Tomato', localName: '', weight: '1 kg', price: 30, originalPrice: 40, rating: 0, ratingCount: '', imageSeed: 'x', imageUrls: [], storeId: 's1', isAvailable: true, availableQuantity: 10, categoryLabel: 'Vegetables' } as unknown as Product;

// Every visible string on the card, in render order.
function strings(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(strings);
  const children = (node as { children?: unknown } | null)?.children;
  return children ? strings(children) : [];
}

async function card() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const view = await render(
    <QueryClientProvider client={client}>
      <ProductCardView product={product} estimatedMinutes={20} categoryWindows={[]} isAvailable />
    </QueryClientProvider>,
  );
  return view;
}

it('Kannada product titles fit the existing card and preserve monetary values', async () => {
  jest.useFakeTimers();
  useLanguageStore.setState({ locale: 'en', chosen: false, revision: 0, dirty: false, pendingOwner: null });
  const cleanup = configureContentTranslations(async (_l, targets) =>
    targets.map((t) => ({ ...t, source: { name: 'Tomato' }, text: { name: 'ಟೊಮೇಟೊ' }, revision: 1 })),
  );
  const english = await card();
  const englishTitle = StyleSheet.flatten(english.getByText('Tomato').props.style);
  const englishTexts = strings(english.toJSON()).filter((c) => c !== 'Tomato');
  english.unmount();

  useLanguageStore.getState().select('kn');
  requestContent('kn', [{ entity: 'product', entityId: 'tomato-1' }]);
  await jest.advanceTimersByTimeAsync(30);
  const kannada = await card();
  const kannadaTitle = StyleSheet.flatten(kannada.getByText('ಟೊಮೇಟೊ').props.style);
  const kannadaTexts = strings(kannada.toJSON()).filter((c) => c !== 'ಟೊಮೇಟೊ');

  expect(kannadaTitle.fontSize).toBeLessThanOrEqual(englishTitle.fontSize);
  expect(kannadaTitle.lineHeight).toBe(englishTitle.lineHeight);
  expect(kannadaTitle.fontFamily).toMatch(/^NotoKannada-/);
  expect(englishTexts.length).toBeGreaterThan(0);
  expect(kannadaTexts).toContain('1 kg');
  expect(kannada.getByLabelText('₹30, MRP ₹40')).toBeTruthy();
  expect(kannada.queryByText('Tomato')).toBeNull();
  cleanup();
  jest.useRealTimers();
});

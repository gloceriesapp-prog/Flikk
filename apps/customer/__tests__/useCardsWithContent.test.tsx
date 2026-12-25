import { renderHook } from '@testing-library/react-native';
import { useCardsWithContent } from '../src/screens/home/today-grid/carousel/useCardsWithContent';

const mockResults = jest.fn();
jest.mock('@tanstack/react-query', () => ({ useQueries: () => mockResults() }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: () => null }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: () => null }));
jest.mock('../src/screens/home/today-grid/api', () => ({ fetchCardPage: jest.fn() }));

const card = (id: string, imageUrl: string | null = null) => ({ id, imageUrl, target: { type: 'tab', id: 'fresh' } }) as never;

test('drops only the cards that loaded with nothing to show', async () => {
  mockResults.mockReturnValue([
    { data: { products: [] } },                        // empty, no artwork: dropped
    { data: { products: [] } },                        // empty but has artwork: kept
    { data: undefined },                               // loading or failed: kept
    { data: { products: [{ isAvailable: true }] } },   // has a product: kept
    { data: { products: [{ isAvailable: false }] } },  // sold out only: dropped
  ]);
  const cards = [card('empty'), card('art', 'https://example.invalid/a.png'), card('loading'), card('full'), card('soldout')];
  const { result } = await renderHook(() => useCardsWithContent(cards, 'lunch'));
  expect((result.current as { id: string }[]).map(c => c.id)).toEqual(['art', 'loading', 'full']);
});

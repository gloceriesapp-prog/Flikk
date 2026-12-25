import { render, screen } from '@testing-library/react-native';
import { ScheduledTodayGridSection as TodayGridSection } from '../src/screens/home/today-grid/TodayGridSection';

const mockQuery: { data: unknown; isPending: boolean; isError: boolean } = { data: undefined, isPending: false, isError: false };
const mockSchedule = jest.fn(() => ({ enabled: true, hero: { id: 'fallback' }, cards: [], slot: 'morning' }));
jest.mock('../src/screens/home/today-grid/carousel/useCardsWithContent', () => ({
  ...jest.requireActual('../src/screens/home/today-grid/carousel/useCardsWithContent'),
  useCardsWithContent: (cards: unknown[]) => cards,
}));
jest.mock('../src/screens/home/today-grid/useTodayGrid', () => ({ useTodayGrid: () => mockQuery }));
jest.mock('../src/screens/home/today-grid/scheduleGrid', () => ({ scheduleGrid: () => mockSchedule() }));
jest.mock('../src/api/appConfig', () => ({ useCopyImage: () => 'https://images.gloceries.com/header.webp' }));
jest.mock('../src/screens/home/today-grid/useCardTap', () => ({ useCardTap: () => jest.fn() }));
jest.mock('../src/screens/home/today-grid/analytics', () => ({ trackAddToCart: jest.fn(), trackTap: jest.fn() }));
jest.mock('../src/screens/home/today-grid/components/TodayGridView', () => ({ TodayGridView: ({ grid }: { grid: { hero: { imageUrl: string } } }) => {
  const { Text } = jest.requireActual('react-native'); return <Text>{grid.hero.imageUrl}</Text>;
} }));
jest.mock('../src/screens/home/today-grid/components/TodayGridSkeleton', () => ({ TodayGridSkeleton: () => null }));
beforeEach(() => { mockSchedule.mockClear(); mockQuery.isPending = false; mockQuery.isError = false; mockQuery.data = undefined; });
it('keeps the published uploaded artwork when a background refresh fails', async () => {
  mockQuery.data = { enabled: true, hero: { id: 'tea-coffee', imageUrl: 'https://images.gloceries.com/uploaded.webp' }, cards: [], slot: 'morning' };
  const view = await render(<TodayGridSection />);
  mockQuery.isError = true;
  await view.rerender(<TodayGridSection />);
  expect(screen.getByText('https://images.gloceries.com/uploaded.webp')).toBeTruthy();
  expect(mockSchedule).not.toHaveBeenCalled();
});
it('keeps an explicitly disabled published grid hidden even after a refresh error', async () => {
  mockQuery.data = { enabled: false, hero: null, cards: [], slot: null }; mockQuery.isError = true;
  await render(<TodayGridSection />);
  expect(screen.toJSON()).toBeNull(); expect(mockSchedule).not.toHaveBeenCalled();
});

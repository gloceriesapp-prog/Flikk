import type { ComponentProps } from 'react';
import { render } from '@testing-library/react-native';
import { TodayCardScreen } from '../src/screens/home/today-grid/card-page/TodayCardScreen';
import { defaultCardPage } from '../../../packages/today-grid/index.js';
const mockProductSection = jest.fn((_props: unknown) => null);
let mockData: Record<string, unknown> = {};
jest.mock('../src/screens/home/today-grid/carousel/useCardsWithContent', () => ({
  ...jest.requireActual('../src/screens/home/today-grid/carousel/useCardsWithContent'),
  useCardsWithContent: (cards: unknown[]) => cards,
}));
jest.mock('@tanstack/react-query', () => ({ useQuery: () => ({ data: mockData, isPending: false, isError: false }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('../src/api/appConfig', () => ({ useCopyImage: () => 'https://images.gloceries.com/grid.webp' }));
jest.mock('../src/components/ScreenStatusBar', () => ({ ScreenStatusBar: () => null }));
jest.mock('../src/navigation/home/useCollectionBottomPadding', () => ({ useCollectionBottomPadding: () => 24 }));
jest.mock('../src/store/useLocationStore', () => ({ useLocationStore: (select: (state: unknown) => unknown) => select({ location: { latitude: 13, longitude: 74 } }) }));
jest.mock('../src/screens/home/category-page/components/FloatingBackButton', () => ({ FloatingBackButton: () => null }));
jest.mock('../src/screens/home/category-page/components/HomeCategoryBanner', () => ({ HomeCategoryBanner: (props: unknown) => {
  const { View } = jest.requireActual('react-native'); return <View testID="page-banner" {...props as object} />;
} }));
jest.mock('../src/screens/home/loading/BrowseLoadingText', () => ({ BrowseLoadingText: () => null, BROWSE_LOADING_COPY: {} }));
jest.mock('../src/screens/home/products/ProductCard', () => ({ ProductCard: () => null }));
jest.mock('../src/screens/home/products/ProductSection', () => ({ ProductSection: (props: unknown) => mockProductSection(props) }));
jest.mock('../src/screens/home/components/HomeSectionButton', () => ({ HomeProductCollectionButton: () => null }));
jest.mock('../src/screens/home/today-grid/TodayGridSection', () => ({ HEADER_IMAGE_KEY: 'key', DEFAULT_HEADER_IMAGE: 'fallback' }));
jest.mock('../src/screens/home/today-grid/card-page/cardProducts', () => ({ loadCardPage: jest.fn() }));
const snapshot = defaultCardPage();
const props = { route: { params: { card: { id: 'tea-coffee', title: 'Card title', bannerUrl: 'https://images.gloceries.com/old.webp', page: snapshot, categories: [], target: { type: 'categories', categories: [] } } } }, navigation: { goBack: jest.fn() } };
it('renders the published header and ordered sections while hiding disabled content', async () => {
  const page = defaultCardPage(); page.title = 'Published page'; page.subtitle = 'Made for you';
  page.sections = [
    { ...page.sections[0], id: 'intro', kind: 'text', title: 'Our story', body: 'Fresh everyday.' },
    { ...page.sections[0], id: 'products', layout: 'horizontal', title: 'Your picks' },
    { ...page.sections[0], id: 'hidden', kind: 'text', body: 'Hidden text', enabled: false },
  ];
  mockData = { products: [{ id: 'p', category: 'Tea' }], pageProducts: [{ id: 'p', category: 'Tea' }], page, bannerUrl: 'https://images.gloceries.com/new.webp' };
  const view = await render(<TodayCardScreen {...props as unknown as ComponentProps<typeof TodayCardScreen>} />);
  expect(view.getByText('Published page')).toBeTruthy();
  expect(view.getByText('Made for you')).toBeTruthy();
  expect(view.getByText('Fresh everyday.')).toBeTruthy();
  expect(view.queryByText('Hidden text')).toBeNull();
  expect(view.getByTestId('page-banner')).toHaveProp('imageUri', 'https://images.gloceries.com/new.webp');
  expect(mockProductSection).toHaveBeenCalledWith(expect.objectContaining({ title: 'Your picks', layout: 'horizontal' }));
});
it('honours a published page disable and cleared banner instead of reviving old route settings', async () => {
  mockData = { products: [{ id: 'p' }], page: null, bannerUrl: null };
  const view = await render(<TodayCardScreen {...props as unknown as ComponentProps<typeof TodayCardScreen>} />);
  expect(view.getByText('Card title')).toBeTruthy();
  expect(view.getByTestId('today-card-products')).toBeTruthy();
  expect(view.getByTestId('page-banner')).toHaveProp('imageUri', 'https://images.gloceries.com/grid.webp');
});

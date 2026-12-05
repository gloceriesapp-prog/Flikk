import { render } from '@testing-library/react-native';
import { View } from 'react-native';
import { HomeBrowseFeed } from '../src/screens/home/browse/HomeBrowseFeed';

jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: jest.requireActual('react-native').View, FlatList: ({ data, renderItem }: { data: unknown[]; renderItem: (row: unknown) => unknown }) => jest.requireActual('react').createElement(jest.requireActual('react-native').View, null, data.map((item, index) => jest.requireActual('react').createElement(jest.requireActual('react').Fragment, { key: index }, renderItem({ item, index })))) }, useAnimatedStyle: (factory: () => unknown) => factory() }));
jest.mock('../src/screens/home/category-page/HomeCategoryContent', () => ({ HomeCategoryContent: () => null, homeCategoryKind: () => 'festival' }));
jest.mock('../src/screens/home/category-page/components/CategoryDeliveryNote', () => ({ CategoryDeliveryNote: () => null, MEAT_CATEGORIES: [] }));
jest.mock('../src/screens/home/content/ManagedHomeTab', () => ({ useManagedHomeSectionItems: () => [{ key: 'christmas-featured-cards', node: jest.requireActual('react').createElement(jest.requireActual('react-native').Text, null, 'Christmas Favourites') }] }));
jest.mock('../src/screens/home/hometab/HomeTabTileGrid', () => ({ HomeTabExtras: () => null, HomeTabTileGrid: () => null }));
jest.mock('../src/screens/home/festival/greeting/FestivalGreetingPanel', () => ({ FestivalGreetingPanel: () => null }));
jest.mock('../src/screens/home/regional/components/UdupiWelcomeBanner', () => ({ UdupiWelcomeBanner: () => null }));
jest.mock('../src/screens/home/sections/AllTabSections', () => ({ useAllTabSectionItems: () => [] }));
jest.mock('../src/screens/home/sweets/SweetsTabContent', () => ({ SweetsTabContent: () => null }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ useHeaderTint: () => ({ value: '#76090F' }) }));
jest.mock('../src/components/media/useImageLookahead', () => ({ useImageLookahead: () => ({ visibleIndices: new Set([0, 1, 2, 3, 4, 5]), onViewableItemsChanged: jest.fn(), viewabilityConfig: {}, parentPriority: 'normal' }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/api/appConfig', () => ({ useCopy: () => '', useCopyImage: () => '' }));

it('shows the saved banner in the actual virtualized Christmas home feed when the legacy greeting is hidden', async () => {
  const view = await render(<HomeBrowseFeed activeTab={{ id: 'existing-christmas', name: 'Christmas', tiles: [], banners: [], contentKey: 'festivals', festival: { enabled: true, title: 'Christmas', backgroundColor: '#F3F8F2', headerColor: '#76090F', headerImageUri: null, bannerImageUri: 'https://images.gloceries.com/saved-welcome.webp' } }} sweets={false} udupi={false} onSelectCategory={jest.fn()} header={<View />} onScroll={jest.fn() as never} onResetScroll={jest.fn()} />);
  expect(view.getAllByText('Christmas Favourites')).toHaveLength(1);
  const tree = JSON.stringify(view.toJSON());
  expect(tree.indexOf('Christmas welcome banner')).toBeLessThan(tree.indexOf('Christmas Favourites'));
  expect(view.getByLabelText('Christmas welcome banner').props.source).toEqual({ uri: 'https://images.gloceries.com/saved-welcome.webp' });
});

import { render } from '@testing-library/react-native';
import { View } from 'react-native';
import { HomeBrowseFeed } from '../src/screens/home/browse/HomeBrowseFeed';

jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { createAnimatedComponent: (component: unknown) => component, View: jest.requireActual('react-native').View, FlatList: ({ data, renderItem }: { data: unknown[]; renderItem: (row: unknown) => unknown }) => jest.requireActual('react').createElement(jest.requireActual('react-native').View, null, data.map((item, index) => jest.requireActual('react').createElement(jest.requireActual('react').Fragment, { key: index }, renderItem({ item, index })))) }, useAnimatedStyle: (factory: () => unknown) => factory() }));
jest.mock('../src/screens/home/category-page/HomeCategoryContent', () => ({ HomeCategoryContent: () => null, homeCategoryKind: () => 'festival' }));
jest.mock('../src/screens/home/content/ManagedHomeTab', () => ({ useManagedHomeSectionItems: () => [{ key: 'christmas-featured-cards', node: jest.requireActual('react').createElement(jest.requireActual('react-native').Text, null, 'Christmas Favourites') }] }));
jest.mock('../src/screens/home/hometab/HomeTabTileGrid', () => ({ HomeTabExtras: () => null, HomeTabTileGrid: () => null }));
jest.mock('../src/screens/home/festival/greeting/FestivalGreetingPanel', () => ({ FestivalGreetingPanel: () => null }));
jest.mock('../src/screens/home/regional/components/UdupiWelcomeBanner', () => ({ UdupiWelcomeBanner: () => null }));
jest.mock('../src/screens/home/sliding-banners/useDefaultSlidingRow', () => ({ useDefaultSlidingRow: () => ({ id: 'shop-categories', cards: [] }), useDefaultStoryRow: () => ({ id: 'story-cards', cards: [] }) }));
jest.mock('../src/screens/home/sections/AllTabSections', () => ({ useAllTabSectionItems: () => [] }));
jest.mock('../src/screens/home/sweets/SweetsTabContent', () => ({ useSweetsSectionItems: () => ['welcome', 'products', 'footer'].map(key => ({ key: `sweets-${key}`, node: jest.requireActual('react').createElement(jest.requireActual('react-native').Text, null, `Sweets ${key}`) })) }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ useHeaderTint: () => ({ value: '#76090F' }) }));
jest.mock('../src/components/media/useImageLookahead', () => ({ useImageLookahead: () => ({ visibleIndices: new Set([0, 1, 2, 3, 4, 5]), onViewableItemsChanged: jest.fn(), viewabilityConfig: {}, parentPriority: 'normal' }) }));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/components/loading/IconBounceLoader', () => ({ IconBounceLoader: ({ testID }: { testID: string }) => jest.requireActual('react').createElement(jest.requireActual('react-native').View, { testID }) }));
jest.mock('../src/screens/home/loading/HomeFeedReadiness', () => ({ HomeFeedReadiness: ({ children }: { children: (ready: boolean, onLayout: () => void) => unknown }) => children(true, () => {}) }));
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }), useCopy: () => '', useCopyImage: () => '' }));

it('shows the saved banner in the actual virtualized Christmas home feed when the legacy greeting is hidden', async () => {
  const view = await render(<HomeBrowseFeed readinessKey="festival-test" activeTab={{ id: 'existing-christmas', name: 'Christmas', tiles: [], banners: [], contentKey: 'festivals', festival: { enabled: true, title: 'Christmas', backgroundColor: '#F3F8F2', headerColor: '#76090F', headerImageUri: null, bannerImageUri: 'https://images.gloceries.com/saved-welcome.webp' } }} sweets={false} udupi={false} onSelectCategory={jest.fn()} header={<View />} onScroll={jest.fn() as never} onResetScroll={jest.fn()} />);
  expect(view.getAllByText('Christmas Favourites')).toHaveLength(1);
  const tree = JSON.stringify(view.toJSON());
  expect(tree.indexOf('Christmas welcome banner')).toBeLessThan(tree.indexOf('Christmas Favourites'));
  expect(view.getByLabelText('Christmas welcome banner').props.source).toEqual({ uri: 'https://images.gloceries.com/saved-welcome.webp' });
});

it('hides the previous destination while the next tab is being prepared', async () => {
  const view = await render(<HomeBrowseFeed readinessKey="festival-test" switching activeTab={{ id: 'old', name: 'Christmas', tiles: [], banners: [], contentKey: 'festivals' }} sweets={false} udupi={false} onSelectCategory={jest.fn()} header={<View testID="current-tab-header" />} onScroll={jest.fn() as never} onResetScroll={jest.fn()} />);
  expect(view.getByTestId('current-tab-header')).toBeTruthy();
  expect(view.getByTestId('home-tab-switching')).toBeTruthy();
  expect(view.getByTestId('skeleton-home')).toBeTruthy();
  expect(view.queryAllByTestId(/^loading-icon-/, { includeHiddenElements: true })).toHaveLength(0);
  expect(view.queryByText('Christmas Favourites')).toBeNull();
});

it('reserves header space while showing and clearing the switching placeholder', async () => {
  const tab = { id: 'old', name: 'Christmas', tiles: [], banners: [], contentKey: 'festivals' as const };
  const props = { activeTab: tab, sweets: false, udupi: false, onSelectCategory: jest.fn(), header: <View testID="persistent-tab-header" style={{ height: 160 }} />, onScroll: jest.fn() as never, onResetScroll: jest.fn() };
  const view = await render(<HomeBrowseFeed readinessKey="festival-test" {...props} />);
  // HomeScreen owns the persistent search/header. The feed receives only
  // its measured spacer, which must retain its height across destination mounts.
  await view.rerender(<HomeBrowseFeed readinessKey="festival-test" {...props} switching />);
  expect(view.getByTestId('persistent-tab-header').props.style.height).toBe(160);
  expect(view.getByTestId('home-tab-switching')).toBeTruthy();
  expect(view.getByTestId('skeleton-home')).toBeTruthy();
  expect(view.queryAllByTestId(/^loading-icon-/, { includeHiddenElements: true })).toHaveLength(0);
  await view.rerender(<HomeBrowseFeed readinessKey="festival-test" {...props} />);
  expect(view.getByTestId('persistent-tab-header').props.style.height).toBe(160);
  expect(view.queryByTestId('home-tab-switching')).toBeNull();
});

it('feeds individual Sweets sections to the shared vertical list', async () => {
  const view = await render(<HomeBrowseFeed readinessKey="festival-test" sweets udupi={false} onSelectCategory={jest.fn()} header={<View />} onScroll={jest.fn() as never} onResetScroll={jest.fn()} />);
  expect(view.getByText('Sweets welcome')).toBeTruthy();
  expect(view.getByText('Sweets products')).toBeTruthy();
  expect(view.getByText('Sweets footer')).toBeTruthy();
});

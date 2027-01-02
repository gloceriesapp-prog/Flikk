import { Profiler } from 'react';
import { Platform } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { HomeCategoryTabs } from '../src/screens/home/components/HomeCategoryTabs';
import type { SharedValue } from 'react-native-reanimated';
import { HomeHeaderHeightContext } from '../src/screens/home/top-header/homeHeaderLayout';

jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));
jest.mock('../src/features/language/translate', () => ({ translateCopy: (text: string) => text, useLanguageRender: () => undefined }));
jest.mock('../src/api/appConfig', () => ({ useCopy: (_key: string, fallback: string) => fallback, useCopyImage: (_key: string, fallback: string) => fallback }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/screens/home/data/useHomeTabs', () => ({ useHomeTabs: () => ({ data: [
  { id: 'fresh', name: 'Fresh', tiles: [], banners: [] },
  { id: 'grocery', name: 'Grocery', tiles: [], banners: [] },
  { id: 'meat', name: 'Non Veg', tiles: [], banners: [] },
  { id: 'dairy', name: 'Dairy', tiles: [], banners: [] },
  { id: 'household', name: 'Household', tiles: [], banners: [] },
  { id: 'udupi', name: 'Udupi', contentKey: 'regional', tiles: [], banners: [], quickCategory: { visible: false, order: null, configured: false } },
] }) }));
jest.mock('../src/screens/home/mode-switch/useHomeModeStore', () => ({ isUdupiTab: () => false }));
jest.mock('../src/screens/home/quick-categories/data', () => ({ quickCategoryArtwork: () => ({}), GROCERY_QUICK_CATEGORY_IMAGE: '' }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({
  useHeaderTint: () => ({ value: '#CFE4FF' }),
  useHeaderIsLight: () => true,
  useTintToWhite: () => ({}),
  fadeProgress: (y: number) => Math.min(1, y / 100),
  HOME_HEADER_COLOR: '#FDEE00',
  useHomeHeaderThemeStore: (select: (state: { color: string | null }) => unknown) => select({ color: null }),
}));

it('keeps one selection surface aligned with the active tab during rapid selections and scrolling', async () => {
  const select = jest.fn();
  const prepare = jest.fn();
  const scroll = { value: 0 } as SharedValue<number>;
  const screen = (activeId: string) => <HomeCategoryTabs activeId={activeId} onSelect={select} onPrepare={prepare} scrollY={scroll} />;
  const view = await render(screen('all'));
  const indicator = view.getByTestId('quick-tab-selection');
  expect(view.queryAllByTestId('quick-tab-active-card')).toHaveLength(1);
  expect(view.queryAllByTestId('quick-tab-underline')).toHaveLength(1);
  expect(view.queryByTestId('category-tab-burst')).toBeNull();
  await fireEvent(view.getByRole('tab', { name: 'Fresh' }), 'pressIn');
  expect(prepare).toHaveBeenCalledWith('fresh');
  for (const [label, id] of [['Fresh', 'fresh'], ['Grocery', 'grocery'], ['All', 'all']]) {
    await fireEvent.press(view.getByRole('tab', { name: label }));
    await view.rerender(screen(id));
    expect(view.getByTestId('quick-tab-selection')).toBe(indicator);
    expect(view.getByRole('tab', { name: label }).props.accessibilityState.selected).toBe(true);
    const tabs = view.getAllByRole('tab');
    const active = tabs.findIndex(tab => tab.props.accessibilityLabel === label);
    expect(view.getByTestId('quick-tab-selection')).toHaveStyle({ left: active * tabs[active].props.style.width });
  }
  expect(select.mock.calls.map(call => call[0])).toEqual(['fresh', 'grocery', 'all']);
  scroll.value = 200;
  await view.rerender(screen('all'));
  expect(view.getByTestId('quick-tab-selection')).toBe(indicator);
});

it.each([360, 430])('shows five compact tabs plus a half-tab preview on a %s dp viewport', async (width) => {
  const {evenTabWidth}=jest.requireActual('../src/screens/home/components/HomeCategoryTabs');
  expect(evenTabWidth(width,4)).toBe(width/4);
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const row = view.getByTestId('quick-tab-strip');
  await fireEvent(row, 'layout', { nativeEvent: { layout: { width } } });
  for (const tab of view.getAllByRole('tab')) expect(tab.props.style.width).toBe(width / 5.5);
  expect(view.getByTestId('quick-tab-strip').props.scrollEnabled).toBe(true);
  expect(view.getByTestId('quick-tab-strip').props.snapToInterval).toBe(width / 5.5);
});

it('records horizontal scrolling without React commits', async () => {
  const commit = jest.fn();
  const view = await render(<Profiler id="tabs" onRender={commit}>
    <HomeCategoryTabs activeId="all" onSelect={jest.fn()} />
  </Profiler>);
  const initial = commit.mock.calls.length;
  const row = view.getByTestId('quick-tab-strip');
  for (const x of [20, 50, 100]) await fireEvent.scroll(row, { nativeEvent: { contentOffset: { x, y: 0 } } });
  expect(commit).toHaveBeenCalledTimes(initial);
});

it('folds icons away after the delivery header scrolls off and restores them at the top', async () => {
  const scroll = { value: 0 } as SharedValue<number>;
  const screen = () => <HomeHeaderHeightContext.Provider value={70}>
    <HomeCategoryTabs activeId="all" onSelect={jest.fn()} scrollY={scroll} />
  </HomeHeaderHeightContext.Provider>;
  const view = await render(screen());
  expect(view.getByTestId('quick-tab-icon-all')).toHaveStyle({ height: 50, opacity: 1 });
  scroll.value = 70;
  await view.rerender(screen());
  expect(view.getByTestId('quick-tab-icon-all')).toHaveStyle({ height: 50 });
  scroll.value = 160;
  await view.rerender(screen());
  expect(view.getByTestId('quick-tab-icon-all')).toHaveStyle({ height: 0, opacity: 0 });
  expect(view.getByRole('tab', { name: 'All' })).toBeTruthy();
  scroll.value = 0;
  await view.rerender(screen());
  expect(view.getByTestId('quick-tab-icon-all')).toHaveStyle({ height: 50, opacity: 1 });
});

it('keeps the bottom open without a divider or native content insets', async () => {
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const strip = view.getByTestId('quick-tab-strip');
  expect(strip.props.contentInsetAdjustmentBehavior).toBe('never');
  expect(strip.props.automaticallyAdjustContentInsets).toBe(false);
  expect(view.queryByTestId('quick-category-divider')).toBeNull();
  expect(view.queryByTestId('quick-category-wave-surface')).toBeNull();
});

it('keeps selected icons and cards the same size and leaves hidden categories hidden', async () => {
  const select = jest.fn();
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={select} />);
  expect(view.queryByRole('tab', { name: 'Udupi' })).toBeNull();
  await fireEvent.press(view.getByRole('tab', { name: 'Fresh' }));
  expect(select).toHaveBeenCalledWith('fresh');
  await view.rerender(<HomeCategoryTabs activeId="fresh" onSelect={select} />);
  expect(view.getByTestId('quick-tab-icon-fresh').props.style).toEqual(view.getByTestId('quick-tab-icon-all').props.style);
  expect(view.getByTestId('quick-tab-active-card')).toHaveStyle({top:4});
  await fireEvent.press(view.getByRole('tab', { name: 'All' }));
  expect(select).toHaveBeenLastCalledWith('all');
});

describe('on Android', () => {
  beforeEach(() => { jest.replaceProperty(Platform, 'OS', 'android'); });
  afterEach(() => { jest.restoreAllMocks(); });

  it.each([[320, 64], [360, 72], [412, 82.4], [800, 84]])('on a %s dp screen each tab slot is %s dp', async (width, slot) => {
    const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
    const row = view.getByTestId('quick-tab-strip');
    await fireEvent(row, 'layout', { nativeEvent: { layout: { width } } });
    for (const tab of view.getAllByRole('tab')) expect(tab.props.style.width).toBe(slot);
    expect(view.getByTestId('quick-tab-active-card')).toHaveStyle({ width: slot - 4, left: 0, top: 0, borderTopLeftRadius: 16 });
    expect(view.getByTestId('quick-tab-icon-all')).toHaveStyle({ height: 40, paddingTop: 12 });
    expect(view.getByTestId('quick-tab-underline')).toHaveStyle({ height: 2 });
  });
});

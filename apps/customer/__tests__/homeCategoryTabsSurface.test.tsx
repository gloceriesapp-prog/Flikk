import { Profiler } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { HomeCategoryTabs } from '../src/screens/home/components/HomeCategoryTabs';
import type { SharedValue } from 'react-native-reanimated';

jest.mock('../src/features/language/LocalizedText', () => ({ LocalizedText: jest.requireActual('react-native').Text }));
jest.mock('../src/features/language/translate', () => ({ translateCopy: (text: string) => text, useLanguageRender: () => undefined }));
jest.mock('../src/api/appConfig', () => ({ useCopyImage: (_key: string, fallback: string) => fallback }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/screens/home/data/useHomeTabs', () => ({ useHomeTabs: () => ({ data: [
  { id: 'fresh', name: 'Fresh', tiles: [], banners: [] },
  { id: 'grocery', name: 'Grocery', tiles: [], banners: [] },
  { id: 'meat', name: 'Non Veg', tiles: [], banners: [] },
  { id: 'dairy', name: 'Dairy', tiles: [], banners: [] },
  { id: 'household', name: 'Household', tiles: [], banners: [] },
] }) }));
jest.mock('../src/screens/home/mode-switch/useHomeModeStore', () => ({ isUdupiTab: () => false }));
jest.mock('../src/screens/home/quick-categories/data', () => ({ quickCategoryArtwork: () => ({}), GROCERY_QUICK_CATEGORY_IMAGE: '' }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({
  useHeaderTint: () => ({ value: '#CFE4FF' }),
  useHeaderAccent: () => ({ value: '#1F5FD6' }),
  useHeaderIsLight: () => true,
  useTintToWhite: () => ({}),
  fadeProgress: (y: number) => Math.min(1, y / 100),
}));

it('keeps one sliding selection surface during rapid selections and after scrolling', async () => {
  const select = jest.fn();
  const prepare = jest.fn();
  const scroll = { value: 0 } as SharedValue<number>;
  const screen = (activeId: string) => <HomeCategoryTabs activeId={activeId} onSelect={select} onPrepare={prepare} scrollY={scroll} />;
  const view = await render(screen('all'));
  const indicator = view.getByTestId('quick-tab-selection');
  expect(view.queryAllByTestId('category-tab-curve')).toHaveLength(1);
  await fireEvent(view.getByRole('tab', { name: 'Fresh' }), 'pressIn');
  expect(prepare).toHaveBeenCalledWith('fresh');
  for (const [label, id] of [['Fresh', 'fresh'], ['Grocery', 'grocery'], ['All', 'all']]) {
    await fireEvent.press(view.getByRole('tab', { name: label }));
    await view.rerender(screen(id));
    expect(view.getByTestId('quick-tab-selection')).toBe(indicator);
    expect(view.getByRole('tab', { name: label }).props.accessibilityState.selected).toBe(true);
  }
  expect(select.mock.calls.map(call => call[0])).toEqual(['fresh', 'grocery', 'all']);
  scroll.value = 200;
  await view.rerender(screen('all'));
  expect(view.getByTestId('quick-tab-selection')).toBe(indicator);
});

it.each([360, 430])('shows five tabs plus a half-tab preview on a %s dp viewport', async (width) => {
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const row = view.getByTestId('quick-tab-strip');
  await fireEvent(row, 'layout', { nativeEvent: { layout: { width } } });
  for (const tab of view.getAllByRole('tab')) expect(tab.props.style.width).toBe(width / 5.5);
  expect(view.getByTestId('quick-tab-strip').props.scrollEnabled).toBe(true);
  expect(view.getByTestId('quick-tab-strip').props.snapToInterval).toBe(width / 5.5);
});

it('records scrolling without React commits or fading icon artwork', async () => {
  const commit = jest.fn();
  const view = await render(<Profiler id="tabs" onRender={commit}>
    <HomeCategoryTabs activeId="all" onSelect={jest.fn()} />
  </Profiler>);
  const initial = commit.mock.calls.length;
  const row = view.getByTestId('quick-tab-strip');
  for (const x of [20, 50, 100]) await fireEvent.scroll(row, { nativeEvent: { contentOffset: { x, y: 0 } } });
  expect(commit).toHaveBeenCalledTimes(initial);
});

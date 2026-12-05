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
] }) }));
jest.mock('../src/screens/home/mode-switch/useHomeModeStore', () => ({ isUdupiTab: () => false }));
jest.mock('../src/screens/home/quick-categories/data', () => ({ quickCategoryArtwork: () => ({}), GROCERY_QUICK_CATEGORY_IMAGE: '' }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({
  useHeaderTint: () => ({ value: '#155DFC' }),
  useTintToWhite: () => ({}),
  fadeProgress: (y: number) => Math.min(1, y / 100),
}));

it('keeps curves mounted before measurement, during rapid selections and after scrolling', async () => {
  const select = jest.fn();
  const prepare = jest.fn();
  const scroll = { value: 0 } as SharedValue<number>;
  const screen = (activeId: string) => <HomeCategoryTabs activeId={activeId} onSelect={select} onPrepare={prepare} scrollY={scroll} />;
  const view = await render(screen('all'));
  // No onLayout has fired: the former rectangle fallback is never needed.
  const curves = view.getAllByTestId('category-tab-curve');
  expect(curves).toHaveLength(4);
  await fireEvent(view.getByRole('tab', { name: 'Fresh' }), 'pressIn');
  expect(prepare).toHaveBeenCalledWith('fresh');
  for (const [label, id] of [['Fresh', 'fresh'], ['Grocery', 'grocery'], ['All', 'all']]) {
    await fireEvent.press(view.getByRole('tab', { name: label }));
    await view.rerender(screen(id));
    expect(view.getAllByTestId('category-tab-curve')[0]).toBe(curves[0]);
    expect(view.getByRole('tab', { name: label }).props.accessibilityState.selected).toBe(true);
  }
  expect(select.mock.calls.map(call => call[0])).toEqual(['fresh', 'grocery', 'all']);
  scroll.value = 200;
  await view.rerender(screen('all'));
  expect(view.getAllByTestId('category-tab-curve')[0]).toBe(curves[0]);
});

it('records tab measurements without re-rendering the row for every tab', async () => {
  const commit = jest.fn();
  const view = await render(<Profiler id="tabs" onRender={commit}>
    <HomeCategoryTabs activeId="all" onSelect={jest.fn()} />
  </Profiler>);
  const initial = commit.mock.calls.length;
  for (const [index, tab] of view.getAllByRole('tab').entries()) {
    await fireEvent(tab, 'layout', { nativeEvent: { layout: { x: index * 80, width: 80, height: 75 } } });
  }
  expect(commit).toHaveBeenCalledTimes(initial);
});

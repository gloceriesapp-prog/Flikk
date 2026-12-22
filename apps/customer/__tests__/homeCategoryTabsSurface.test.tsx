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
  useHeaderIsLight: () => true,
  useTintToWhite: () => ({}),
  fadeProgress: (y: number) => Math.min(1, y / 100),
  HOME_HEADER_COLOR: '#FF5200',
  useHomeHeaderThemeStore: (select: (state: { color: string | null }) => unknown) => select({ color: null }),
}));

it('keeps one sliding selection surface during rapid selections and after scrolling', async () => {
  const select = jest.fn();
  const prepare = jest.fn();
  const scroll = { value: 0 } as SharedValue<number>;
  const screen = (activeId: string) => <HomeCategoryTabs activeId={activeId} onSelect={select} onPrepare={prepare} scrollY={scroll} />;
  const view = await render(screen('all'));
  const indicator = view.getByTestId('quick-tab-selection');
  expect(view.queryAllByTestId('category-tab-burst')).toHaveLength(1);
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

it.each([360, 430])('shows four tabs plus a half-tab preview on a %s dp viewport', async (width) => {
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const row = view.getByTestId('quick-tab-strip');
  await fireEvent(row, 'layout', { nativeEvent: { layout: { width } } });
  for (const tab of view.getAllByRole('tab')) expect(tab.props.style.width).toBe(width / 4.5);
  expect(view.getByTestId('quick-tab-strip').props.scrollEnabled).toBe(true);
  expect(view.getByTestId('quick-tab-strip').props.snapToInterval).toBe(width / 4.5);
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

it('draws a closed cloud badge and a wave that repeats exactly per tab', () => {
  const { burstPath, wavePath } = jest.requireActual('../src/screens/home/components/CategoryTabDecor');
  expect(burstPath(84, 66)).toMatch(/^M[\d. C]+Z$/);
  const tab = wavePath(80, 40);
  expect(wavePath(160, 40).startsWith(tab)).toBe(true);
  expect(tab.split('Q')).toHaveLength(5);
});

it('keeps the nested strip free of native bottom insets and fits the wave exactly', async () => {
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const strip = view.getByTestId('quick-tab-strip');
  expect(strip.props.contentInsetAdjustmentBehavior).toBe('never');
  expect(strip.props.automaticallyAdjustContentInsets).toBe(false);
  const { WAVE_HEIGHT, WAVE_AMPLITUDE, WAVE_STROKE } = jest.requireActual('../src/screens/home/components/CategoryTabDecor');
  expect(WAVE_HEIGHT / 2 + WAVE_AMPLITUDE + WAVE_STROKE / 2).toBeCloseTo(WAVE_HEIGHT);
});

it('ends the painted header at the wave rather than a rectangular bottom strip', async () => {
  const view = await render(<HomeCategoryTabs activeId="all" onSelect={jest.fn()} />);
  const { WAVE_HEIGHT, WAVE_JOIN_OVERLAP, WAVE_AMPLITUDE, waveFillPath } = jest.requireActual('../src/screens/home/components/CategoryTabDecor');
  expect(view.getByTestId('quick-category-wave-surface').props.style.marginBottom).toBe(-WAVE_HEIGHT);
  const styles = view.getByTestId('quick-tab-background').props.style;
  expect(styles[0].bottom).toBe(WAVE_HEIGHT - WAVE_JOIN_OVERLAP);
  expect(WAVE_JOIN_OVERLAP).toBeGreaterThan(0);
  expect(WAVE_JOIN_OVERLAP).toBeLessThan(WAVE_HEIGHT / 2 - WAVE_AMPLITUDE);
  expect(waveFillPath(160, 40)).toMatch(/L160 0H0Z$/);
});

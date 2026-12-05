import { act, renderHook } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
import { HEADER_COLORS, HomeHeaderThemeProvider, headerStripColor, useHeaderTint, useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';
import { useHomeModeStore } from '../src/screens/home/mode-switch/useHomeModeStore';

jest.mock('react-native-reanimated', () => ({
  useSharedValue: (initial: string) => jest.requireActual<typeof import('react')>('react').useRef({ value: initial, set(value: string) { this.value = value; } }).current,
  withTiming: jest.fn((value: string) => value),
  Easing: { cubic: 'cubic', out: (value: string) => value },
  ReduceMotion: { System: 'system' },
}));

beforeEach(() => {
  useHomeHeaderThemeStore.setState({ color: HEADER_COLORS.all, gloceriesColor: HEADER_COLORS.all });
  useHomeModeStore.setState({ mode: 'gloceries' });
  jest.clearAllMocks();
});

it('all header pieces share one tint and start one coordinated transition per intent', async () => {
  const { result } = await renderHook(() => [useHeaderTint(), useHeaderTint(), useHeaderTint(true)], { wrapper: HomeHeaderThemeProvider });
  expect(result.current[0]).toBe(result.current[1]);
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#CBEFD3'); });
  expect(result.current[0]!.value).toBe('#CBEFD3');
  expect(result.current[2]!.value).toBe(headerStripColor('#CBEFD3'));
  expect(withTiming).toHaveBeenCalledTimes(3);
  expect(withTiming).toHaveBeenCalledWith('#CBEFD3', expect.objectContaining({ duration: 220, reduceMotion: 'system' }));
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#CBEFD3'); });
  expect(withTiming).toHaveBeenCalledTimes(3);
});

it('sets the tint before mode subscribers render and restores the selected Gloceries category', () => {
  useHomeHeaderThemeStore.getState().setColor('#CBEFD3');
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeModeStore.subscribe(() => observed.push(useHomeHeaderThemeStore.getState().color));
  useHomeModeStore.getState().setMode('udupi');
  useHomeModeStore.getState().setMode('gloceries');
  useHomeModeStore.getState().setMode('gloceries');
  unsubscribe();
  expect(observed).toEqual([HEADER_COLORS.udupi, '#CBEFD3']);
});

it('rapid changes use the latest intent without resetting through the All background', async () => {
  const { result } = await renderHook(() => useHeaderTint(), { wrapper: HomeHeaderThemeProvider });
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeHeaderThemeStore.subscribe(state => observed.push(state.color));
  await act(() => {
    useHomeHeaderThemeStore.getState().setColor('#DCE0FB');
    useHomeModeStore.getState().setMode('udupi');
    useHomeModeStore.getState().setMode('gloceries');
  });
  unsubscribe();
  expect(observed).toEqual(['#DCE0FB', HEADER_COLORS.udupi, '#DCE0FB']);
  expect(result.current.value).toBe('#DCE0FB');
});

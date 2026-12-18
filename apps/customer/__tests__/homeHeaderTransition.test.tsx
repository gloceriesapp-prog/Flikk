import { act, renderHook } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
import { HEADER_COLORS, HomeHeaderThemeProvider, headerStripColor, useHeaderTint, useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';
import { useHomeModeStore } from '../src/screens/home/mode-switch/useHomeModeStore';

jest.mock('react-native-reanimated', () => ({
  useSharedValue: (initial: string) => jest.requireActual<typeof import('react')>('react').useRef({ value: initial, set(value: string) { this.value = value; } }).current,
  useDerivedValue: (factory: () => unknown) => ({ get value() { return factory(); } }),
  runOnUI: (worklet: (...args: unknown[]) => unknown) => worklet,
  interpolateColor: (progress: number, _input: number[], output: string[]) => output[progress >= 1 ? 1 : 0],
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
  const { result } = await renderHook(() => [useHeaderTint(), useHeaderTint(), useHeaderTint(true), useHeaderTint('bottom')], { wrapper: HomeHeaderThemeProvider });
  expect(result.current[0]).toBe(result.current[1]);
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#C4ECB0'); });
  expect(result.current[0]!.value).toBe('#C4ECB0');
  expect(result.current[2]!.value).toBe(headerStripColor('#C4ECB0'));
  expect(result.current[3]!.value).toBe('#C4ECB0');
  expect(withTiming).toHaveBeenCalledTimes(4);
  expect(withTiming).toHaveBeenCalledWith('#C4ECB0', expect.objectContaining({ duration: 220, reduceMotion: 'system' }));
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#C4ECB0'); });
  expect(withTiming).toHaveBeenCalledTimes(4);
});

it('sets the tint before mode subscribers render and restores the selected Gloceries category', () => {
  useHomeHeaderThemeStore.getState().setColor('#C4ECB0');
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeModeStore.subscribe(() => observed.push(useHomeHeaderThemeStore.getState().color));
  useHomeModeStore.getState().setMode('udupi');
  useHomeModeStore.getState().setMode('gloceries');
  useHomeModeStore.getState().setMode('gloceries');
  unsubscribe();
  expect(observed).toEqual([HEADER_COLORS.udupi, '#C4ECB0']);
});

it('rapid changes use the latest intent without resetting through the All background', async () => {
  const { result } = await renderHook(() => useHeaderTint(), { wrapper: HomeHeaderThemeProvider });
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeHeaderThemeStore.subscribe(state => observed.push(state.color));
  await act(() => {
    useHomeHeaderThemeStore.getState().setColor('#DDD8FF');
    useHomeModeStore.getState().setMode('udupi');
    useHomeModeStore.getState().setMode('gloceries');
  });
  unsubscribe();
  expect(observed).toEqual(['#DDD8FF', HEADER_COLORS.udupi, '#DDD8FF']);
  expect(result.current.value).toBe('#DDD8FF');
});

it('keeps Sweets tint, strip and wave on the same palette after rapid category/mode changes', async () => {
  const { result } = await renderHook(() => [useHeaderTint(), useHeaderTint(true), useHeaderTint('bottom')], { wrapper: HomeHeaderThemeProvider });
  await act(() => {
    useHomeHeaderThemeStore.getState().setColor('#72C150');
    useHomeModeStore.getState().setMode('udupi');
    useHomeModeStore.getState().setMode('gloceries');
    useHomeHeaderThemeStore.getState().setColor('#F07AAE');
  });
  expect(result.current.map(color => color.value)).toEqual(['#F07AAE', '#D9568F', '#FFE8F2']);
});

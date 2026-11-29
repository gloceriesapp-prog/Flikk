import { act, renderHook } from '@testing-library/react-native';
import { withTiming } from 'react-native-reanimated';
import { HEADER_COLORS, HomeHeaderThemeProvider, deepen, useHeaderTint, useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';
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
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#16A34A'); });
  expect(result.current[0]!.value).toBe('#16A34A');
  expect(result.current[2]!.value).toBe(deepen('#16A34A'));
  expect(withTiming).toHaveBeenCalledTimes(2);
  expect(withTiming).toHaveBeenCalledWith('#16A34A', expect.objectContaining({ duration: 220, reduceMotion: 'system' }));
  await act(() => { useHomeHeaderThemeStore.getState().setColor('#16A34A'); });
  expect(withTiming).toHaveBeenCalledTimes(2);
});

it('sets the tint before mode subscribers render and restores the selected Gloceries category', () => {
  useHomeHeaderThemeStore.getState().setColor('#16A34A');
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeModeStore.subscribe(() => observed.push(useHomeHeaderThemeStore.getState().color));
  useHomeModeStore.getState().setMode('udupi');
  useHomeModeStore.getState().setMode('gloceries');
  useHomeModeStore.getState().setMode('gloceries');
  unsubscribe();
  expect(observed).toEqual([HEADER_COLORS.udupi, '#16A34A']);
});

it('rapid changes use the latest intent without resetting through the All background', async () => {
  const { result } = await renderHook(() => useHeaderTint(), { wrapper: HomeHeaderThemeProvider });
  const observed: (string | null)[] = [];
  const unsubscribe = useHomeHeaderThemeStore.subscribe(state => observed.push(state.color));
  await act(() => {
    useHomeHeaderThemeStore.getState().setColor('#0284C7');
    useHomeModeStore.getState().setMode('udupi');
    useHomeModeStore.getState().setMode('gloceries');
  });
  unsubscribe();
  expect(observed).toEqual(['#0284C7', HEADER_COLORS.udupi, '#0284C7']);
  expect(result.current.value).toBe('#0284C7');
});

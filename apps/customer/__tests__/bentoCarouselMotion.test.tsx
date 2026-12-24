import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { useBentoCarousel } from '../src/screens/home/today-grid/carousel/useBentoCarousel';
import { BENTO_ADVANCE_MS } from '../src/screens/home/today-grid/carousel/carouselLayout';
let mockFocused = true;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
let changeApp: (state: AppStateStatus) => void;
let changeMotion: (enabled: boolean) => void;
beforeEach(() => {
  jest.useFakeTimers(); mockFocused = true;
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => { changeApp = listener; return { remove: jest.fn() }; });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((_event: string, listener: (enabled: boolean) => void) => { changeMotion = listener; return { remove: jest.fn() }; }) as unknown as typeof AccessibilityInfo.addEventListener);
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
const tick = async () => { await act(async () => { jest.advanceTimersByTime(BENTO_ADVANCE_MS); }); };
it('advances one panel at a time and loops back to the start', async () => {
  const hook = await renderHook(() => useBentoCarousel(3, 300));
  await act(() => changeApp('active'));
  await tick(); expect(hook.result.current.active).toBe(1);
  await tick(); expect(hook.result.current.active).toBe(2);
  await tick(); expect(hook.result.current.active).toBe(0);
});
it('pauses for touch, product details, background and reduced motion', async () => {
  const hook = await renderHook(() => useBentoCarousel(5, 300));
  await act(() => changeApp('active'));
  await act(() => hook.result.current.setTouching(true)); await tick(); expect(hook.result.current.active).toBe(0);
  await act(() => hook.result.current.setTouching(false));
  await act(() => hook.result.current.setOverlayOpen(true)); await tick(); expect(hook.result.current.active).toBe(0);
  await act(() => hook.result.current.setOverlayOpen(false));
  await act(() => changeApp('background')); await tick(); expect(hook.result.current.active).toBe(0);
  await act(() => changeApp('active')); await tick(); expect(hook.result.current.active).toBe(1);
  await act(() => changeMotion(true)); await tick(); expect(hook.result.current.active).toBe(1);
});
it('pauses away from Home and keeps the manually selected panel', async () => {
  const hook = await renderHook(() => useBentoCarousel(5, 300));
  await act(() => changeApp('active'));
  await act(() => hook.result.current.settle(900)); expect(hook.result.current.active).toBe(2);
  mockFocused = false; await hook.rerender(undefined); await tick(); expect(hook.result.current.active).toBe(2);
});
it('does not rotate a single-card schedule', async () => {
  const hook = await renderHook(() => useBentoCarousel(1, 300));
  await act(() => changeApp('active'));
  await tick(); expect(hook.result.current.active).toBe(0);
});

it('starts on the hero with a preceding card and rebases either loop boundary invisibly', async () => {
  const hook = await renderHook(() => useBentoCarousel(3, 300));
  expect(hook.result.current.initialOffset).toBe(300);
  const scrollTo = jest.fn();
  hook.result.current.ref.current = { scrollTo } as unknown as import('react-native').ScrollView;
  await act(() => hook.result.current.settle(0));
  expect(hook.result.current.active).toBe(2);
  expect(scrollTo).toHaveBeenLastCalledWith({ x: 900, animated: false });
  await act(() => hook.result.current.settle(1200));
  expect(hook.result.current.active).toBe(0);
  expect(scrollTo).toHaveBeenLastCalledWith({ x: 300, animated: false });
});
it('animates forwards through the last card into the hero duplicate', async () => {
  const hook = await renderHook(() => useBentoCarousel(3, 300));
  const scrollTo = jest.fn();
  hook.result.current.ref.current = { scrollTo } as unknown as import('react-native').ScrollView;
  await act(() => changeApp('active'));
  await act(() => hook.result.current.goTo(2));
  await tick();
  expect(hook.result.current.active).toBe(0);
  expect(scrollTo).toHaveBeenLastCalledWith({ x: 1200, animated: true });
});

it('keeps editorial autoplay paused while manual swipes loop in both directions', async () => {
  const hook = await renderHook(() => useBentoCarousel(4, 300, false));
  const scrollTo = jest.fn();
  hook.result.current.ref.current = { scrollTo } as unknown as import('react-native').ScrollView;
  await act(() => changeApp('active'));
  await tick(); expect(hook.result.current.active).toBe(0);
  await act(() => hook.result.current.settle(1500));
  expect(hook.result.current.active).toBe(0);
  expect(scrollTo).toHaveBeenLastCalledWith({ x: 300, animated: false });
  await act(() => hook.result.current.settle(0));
  expect(hook.result.current.active).toBe(3);
  expect(scrollTo).toHaveBeenLastCalledWith({ x: 1200, animated: false });
  await tick(); expect(hook.result.current.active).toBe(3);
});

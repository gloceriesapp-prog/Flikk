import { act, renderHook } from '@testing-library/react-native';
import { useSettledHomeContent } from '../src/screens/home/browse/useSettledHomeContent';

jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ HEADER_SWITCH_MS: 220 }));
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('keeps the existing feed through the tint transition and commits only the latest tap', async () => {
  const { result, rerender } = await renderHook<string, { tab: string }>(({ tab }) => useSettledHomeContent(tab, true), { initialProps: { tab: 'All' } });
  await rerender({ tab: 'Fresh' });
  await act(() => jest.advanceTimersByTime(200));
  expect(result.current).toBe('All');
  await rerender({ tab: 'Grocery' });
  await act(() => jest.advanceTimersByTime(259));
  expect(result.current).toBe('All');
  await act(() => jest.advanceTimersByTime(1));
  expect(result.current).toBe('Grocery');
});

it('cancels hidden-screen work and applies current intent on return', async () => {
  const { result, rerender } = await renderHook<string, { tab: string; focused: boolean }>(({ tab, focused }) => useSettledHomeContent(tab, focused), { initialProps: { tab: 'All', focused: true } });
  await rerender({ tab: 'Fresh', focused: true });
  await rerender({ tab: 'Udupi', focused: false });
  await act(() => jest.advanceTimersByTime(1000));
  expect(result.current).toBe('All');
  await rerender({ tab: 'Udupi', focused: true });
  await act(() => jest.advanceTimersByTime(260));
  expect(result.current).toBe('Udupi');
});

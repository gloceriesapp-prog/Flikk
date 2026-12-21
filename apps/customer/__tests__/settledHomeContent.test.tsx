import { useDeferredValue } from 'react';
import { renderHook } from '@testing-library/react-native';
import { useSettledHomeContent } from '../src/screens/home/browse/useSettledHomeContent';

jest.mock('react', () => ({ ...jest.requireActual('react'), useDeferredValue: jest.fn() }));
const deferred = jest.mocked(useDeferredValue);
beforeEach(() => { deferred.mockReturnValue('previous'); });

it('prepares cold destinations at deferred priority', async () => {
  const { result } = await renderHook(() => useSettledHomeContent('next', true));
  expect(result.current).toBe('previous');
});
it('keeps shelf rendering deferred when revisiting destinations', async () => {
  const { result, rerender } = await renderHook<string, { tab: string }>(({ tab }) => useSettledHomeContent(tab, true), { initialProps: { tab: 'grocery' } });
  expect(result.current).toBe('previous');
  await rerender({ tab: 'fresh' });
  expect(result.current).toBe('previous');
  await rerender({ tab: 'grocery' });
  expect(result.current).toBe('previous');
});
it('does not change the hidden Home destination for a cached selection', async () => {
  const { result } = await renderHook(() => useSettledHomeContent('next', false));
  expect(result.current).toBe('previous');
});

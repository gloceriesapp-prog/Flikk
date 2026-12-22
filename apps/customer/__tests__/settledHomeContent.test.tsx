import { useDeferredValue } from 'react';
import { renderHook } from '@testing-library/react-native';
import { useSettledHomeContent } from '../src/screens/home/browse/useSettledHomeContent';

jest.mock('react', () => ({ ...jest.requireActual('react'), useDeferredValue: jest.fn() }));
const deferred = jest.mocked(useDeferredValue);
beforeEach(() => { deferred.mockReturnValue('previous'); });

it('prepares cold destinations at deferred priority', async () => {
  const { result } = await renderHook(() => useSettledHomeContent('next', true, false));
  expect(result.current).toBe('previous');
});
it('shows a cached destination immediately without the switching placeholder', async () => {
  const { result, rerender } = await renderHook<string, { tab: string }>(({ tab }) => useSettledHomeContent(tab, true, true), { initialProps: { tab: 'grocery' } });
  expect(result.current).toBe('grocery');
  await rerender({ tab: 'fresh' });
  expect(result.current).toBe('fresh');
  await rerender({ tab: 'grocery' });
  expect(result.current).toBe('grocery');
});
it('does not change the hidden Home destination for a cached selection', async () => {
  const { result } = await renderHook(() => useSettledHomeContent('next', false, true));
  expect(result.current).toBe('previous');
});

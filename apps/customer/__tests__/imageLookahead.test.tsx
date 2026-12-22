import { act, renderHook } from '@testing-library/react-native';
import type { ViewToken } from 'react-native';
import { imageWarmQueue } from '../src/components/media/imageWarmService';
import { useImageLookahead } from '../src/components/media/useImageLookahead';
import { ImageRequestPriorityContext } from '../src/components/media/ImageRequestPriority';

jest.mock('../src/components/media/imageWarmService', () => ({ imageWarmQueue: { setWindow: jest.fn(), release: jest.fn() } }));
const rows = Array.from({ length: 20 }, (_, i) => `https://images.example/${i}.webp`);
const imagesFor = (uri: string) => [uri];
beforeEach(() => jest.clearAllMocks());

it('warms upcoming unmounted rows, follows scrolling and releases obsolete screen work', async () => {
  const clock = jest.spyOn(Date, 'now').mockReturnValue(1000);
  const hook = await renderHook(() => useImageLookahead(rows, imagesFor, 2, 3));
  expect(imageWarmQueue.setWindow).toHaveBeenLastCalledWith(expect.any(Symbol), rows.slice(2, 5));
  const stableCallback = hook.result.current.onViewableItemsChanged;
  clock.mockReturnValue(3000);
  await act(() => stableCallback({ viewableItems: [{ index: 6, isViewable: true, item: rows[6], key: '6' } as ViewToken] }));
  expect(imageWarmQueue.setWindow).toHaveBeenLastCalledWith(expect.any(Symbol), rows.slice(7, 10));
  expect(hook.result.current.onViewableItemsChanged).toBe(stableCallback);
  expect(hook.result.current.visibleIndices.has(6)).toBe(true);
  await hook.unmount();
  expect(imageWarmQueue.release).toHaveBeenCalled();
  clock.mockRestore();
});

it('does not preload a rail mounted inside an offscreen section', async () => {
  await renderHook(() => useImageLookahead(rows, imagesFor, 4, 6), {
    wrapper: ({ children }) => <ImageRequestPriorityContext.Provider value="low">{children}</ImageRequestPriorityContext.Provider>,
  });
  expect(imageWarmQueue.setWindow).not.toHaveBeenCalled();
  expect(imageWarmQueue.release).toHaveBeenCalled();
});

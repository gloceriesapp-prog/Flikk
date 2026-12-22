import { imageLoadingPolicy, imageLookaheadRange } from '../src/components/media/imageLoadingPolicy';
import { ImageWarmQueue } from '../src/components/media/ImageWarmQueue';

it('reduces speculative work on metered networks and low memory while preserving covers', async () => {
  const constrained = imageLoadingPolicy(2 * 1024 ** 3, false, false);
  expect(constrained).toEqual({ concurrency: 1, pendingLimit: 12, secondary: false });
  expect(imageLoadingPolicy(null, true, false)).toEqual(constrained);
  expect(imageLoadingPolicy(8 * 1024 ** 3, false, true)).toEqual(constrained);
  const load = jest.fn(() => new Promise<boolean>(() => {}));
  const queue = new ImageWarmQueue(load);
  queue.setPaused(true);
  queue.setPolicy(constrained);
  queue.setWindow(Symbol(), ['https://images.example/secondary'], 0);
  queue.setWindow(Symbol(), Array.from({ length: 16 }, (_, i) => `https://images.example/${i}`));
  queue.setPaused(false);
  await Promise.resolve();
  expect(load).toHaveBeenCalledTimes(1);
  expect(load).toHaveBeenCalledWith('https://images.example/0');
  expect(queue.snapshot().pending).toBeLessThanOrEqual(12);
});

it('warms ahead of slow/fast movement and reverses the window when scrolling backwards', () => {
  expect(imageLookaheadRange(2, 5, { first: 0, time: 0 }, 2000, 4)).toEqual({ from: 6, count: 4, backwards: false });
  expect(imageLookaheadRange(12, 15, { first: 0, time: 0 }, 500, 4)).toEqual({ from: 16, count: 8, backwards: false });
  expect(imageLookaheadRange(3, 6, { first: 12, time: 500 }, 900, 4)).toEqual({ from: 0, count: 3, backwards: true });
});

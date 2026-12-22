import { ImageWarmQueue } from '../src/components/media/ImageWarmQueue';
const url = (name: string) => `https://images.example/${name}.webp`;
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

it('bounds concurrency, shares duplicate requests and replaces obsolete queued windows', async () => {
  const resolvers = new Map<string, (value: boolean) => void>();
  const load = jest.fn((uri: string) => new Promise<boolean>(resolve => resolvers.set(uri, resolve)));
  const queue = new ImageWarmQueue(load);
  const owner = Symbol();
  queue.setWindow(owner, ['data:ignored', undefined, url('a'), url('a'), url('b'), url('stale')]);
  await flush();
  expect(load.mock.calls.map(([uri]) => uri)).toEqual([url('a'), url('b')]);
  queue.setWindow(owner, [url('new-a'), url('new-b')]);
  queue.setWindow(Symbol(), [url('new-a')]);
  resolvers.get(url('a'))!(true); resolvers.get(url('b'))!(true);
  await flush();
  expect(load.mock.calls.map(([uri]) => uri)).toEqual([url('a'), url('b'), url('new-a'), url('new-b')]);
  expect(queue.snapshot().active).toBe(2);
  expect(load).not.toHaveBeenCalledWith(url('stale'));
});

it('drops pending work when its screen unmounts and pauses new work in background', async () => {
  const resolve: ((value: boolean) => void)[] = [];
  const load = jest.fn(() => new Promise<boolean>(done => resolve.push(done)));
  const queue = new ImageWarmQueue(load), owner = Symbol();
  queue.setPaused(true);
  queue.setWindow(owner, [url('a'), url('b'), url('c')]);
  await flush(); expect(load).not.toHaveBeenCalled();
  queue.setPaused(false); await flush(); expect(load).toHaveBeenCalledTimes(2);
  queue.release(owner);
  resolve.forEach(done => done(true)); await flush();
  expect(load).toHaveBeenCalledTimes(2);
  expect(queue.snapshot()).toMatchObject({ active: 0, pending: 0 });
});

it('warms upcoming covers before secondary gallery photos', async () => {
  const load = jest.fn((_uri: string) => new Promise<boolean>(() => {}));
  const queue = new ImageWarmQueue(load);
  queue.setPaused(true);
  queue.setWindow(Symbol(), [url('cover-a'), url('cover-b')]);
  queue.setWindow(Symbol(), [url('gallery-a'), url('gallery-b')], 0);
  queue.setPaused(false);
  await flush();
  expect(load.mock.calls.map(([uri]) => uri)).toEqual([url('cover-a'), url('cover-b')]);
});

it('reuses warmed images, bounds the queue and remembered URLs, and retries failures later', async () => {
  let now = 1;
  const load = jest.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
  const queue = new ImageWarmQueue(load, () => now), owner = Symbol();
  queue.setWindow(owner, [url('retry')]); await flush();
  queue.setWindow(owner, [url('retry')]); await flush(); expect(load).toHaveBeenCalledTimes(1);
  now += 15_001;
  queue.setWindow(owner, [url('retry')]); await flush(); expect(load).toHaveBeenCalledTimes(2);
  queue.setWindow(owner, [url('retry')]); await flush(); expect(load).toHaveBeenCalledTimes(2);
  for (let page = 0; page < 20; page++) {
    queue.setWindow(owner, Array.from({ length: 16 }, (_, i) => url(`${page}-${i}`)));
    for (let i = 0; i < 10; i++) await flush();
  }
  expect(queue.snapshot().remembered).toBeLessThanOrEqual(256);
  expect(queue.snapshot().pending).toBeLessThanOrEqual(32);
});

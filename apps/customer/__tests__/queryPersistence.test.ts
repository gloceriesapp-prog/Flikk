import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { createQueryPersistence, type PersistStorage } from '../src/features/account-session/queryPersistence';
import { queryRetryDelay } from '../src/features/account-session/accountCache';

function memoryStorage(): PersistStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => { data.set(key, value); },
    removeItem: async (key) => { data.delete(key); },
  };
}

async function saveFrom(storage: PersistStorage, fill: (client: QueryClient) => void, now = () => 1000) {
  const persistence = createQueryPersistence(storage, '1.0.4', now);
  const client = new QueryClient();
  await persistence.attach(client);
  fill(client);
  jest.advanceTimersByTime(1000);
  await persistence.attach(new QueryClient()); // flushes the queued save
  return persistence;
}

describe('query cache persistence', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('saves only when a saved query gets new data, not on screen mounts or private queries', async () => {
    const storage = memoryStorage();
    const setItem = jest.spyOn(storage, 'setItem');
    const persistence = createQueryPersistence(storage, '1.0.4', () => 1000);
    const client = new QueryClient();
    await persistence.attach(client);
    client.setQueryData(['addresses', 'customer-a'], ['home address']);
    for (let i = 0; i < 20; i++) {
      const stop = new QueryObserver(client, { queryKey: ['home', 'sections'], enabled: false }).subscribe(() => {});
      stop();
    }
    jest.advanceTimersByTime(5000);
    await persistence.attach(new QueryClient());
    expect(setItem).not.toHaveBeenCalled();

    const next = new QueryClient();
    await persistence.attach(next);
    next.setQueryData(['home', 'sections'], ['deals']);
    jest.advanceTimersByTime(1000);
    await persistence.attach(new QueryClient());
    expect(setItem).toHaveBeenCalledTimes(1);
  });

  it('restores allowlisted catalogue queries only, never private ones', async () => {
    const storage = memoryStorage();
    await saveFrom(storage, (client) => {
      client.setQueryData(['home', 'sections'], ['deals']);
      client.setQueryData(['home', 'nearest-store', 1, 2], { id: 's1' });
      client.setQueryData(['addresses', 'customer-a'], ['home address']);
      client.setQueryData(['checkout-quote', 'customer-a'], { total: 100 });
      client.setQueryData(['customer-onboarding', 'customer-a'], { name: 'Private name', age: 25 });
    });
    const restored = new QueryClient();
    await createQueryPersistence(storage, '1.0.4', () => 2000).attach(restored);
    expect(restored.getQueryData(['home', 'sections'])).toEqual(['deals']);
    expect(restored.getQueryData(['home', 'nearest-store', 1, 2])).toEqual({ id: 's1' });
    expect(restored.getQueryData(['addresses', 'customer-a'])).toBeUndefined();
    expect(restored.getQueryData(['checkout-quote', 'customer-a'])).toBeUndefined();
    expect(restored.getQueryData(['customer-onboarding', 'customer-a'])).toBeUndefined();
  });

  it('ignores a snapshot from another app version or older than 7 days', async () => {
    const storage = memoryStorage();
    await saveFrom(storage, (client) => client.setQueryData(['home-tabs'], ['all']));
    const otherVersion = new QueryClient();
    await createQueryPersistence(storage, '1.0.5', () => 2000).attach(otherVersion);
    expect(otherVersion.getQueryData(['home-tabs'])).toBeUndefined();
    const expired = new QueryClient();
    await createQueryPersistence(storage, '1.0.4', () => 1000 + 7 * 24 * 60 * 60 * 1000).attach(expired);
    expect(expired.getQueryData(['home-tabs'])).toBeUndefined();
    // Two days old still restores, so a cold start the next weekend paints at once.
    const recent = new QueryClient();
    await createQueryPersistence(storage, '1.0.4', () => 1000 + 2 * 24 * 60 * 60 * 1000).attach(recent);
    expect(recent.getQueryData(['home-tabs'])).toEqual(['all']);
  });

  it('rejects future snapshots and strips private injected queries and mutations on restore', async () => {
    const storage = memoryStorage();
    await saveFrom(storage, (client) => client.setQueryData(['home-tabs'], ['all']));
    const [key, raw] = [...storage.data.entries()][0];
    const saved = JSON.parse(raw);
    const query = saved.state.queries[0];
    saved.state.queries.push({ ...query, queryKey: ['orders'], queryHash: '["orders"]' });
    saved.state.mutations = [{ state: { status: 'pending' } }];
    storage.data.set(key, JSON.stringify(saved));
    const client = new QueryClient();
    await createQueryPersistence(storage, '1.0.4', () => 2000).attach(client);
    expect(client.getQueryData(['home-tabs'])).toEqual(['all']);
    expect(client.getQueryData(['orders'])).toBeUndefined();
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    const future = new QueryClient();
    await createQueryPersistence(storage, '1.0.4', () => 999).attach(future);
    expect(future.getQueryData(['home-tabs'])).toBeUndefined();
  });

  it('discard wipes the snapshot before the next account restores', async () => {
    const storage = memoryStorage();
    const persistence = await saveFrom(storage, (client) => client.setQueryData(['home-tabs'], ['all']));
    expect(storage.data.size).toBe(1);
    void persistence.discard();
    const next = new QueryClient();
    await persistence.attach(next);
    expect(next.getQueryData(['home-tabs'])).toBeUndefined();
    expect(storage.data.size).toBe(0);
  });
});

describe('queryRetryDelay', () => {
  it('is full jitter over an exponential window capped at 30s', () => {
    expect(queryRetryDelay(0, () => 0)).toBe(0);
    expect(queryRetryDelay(0, () => 0.5)).toBe(500);
    expect(queryRetryDelay(1, () => 0.5)).toBe(1000);
    expect(queryRetryDelay(20, () => 0.999)).toBeLessThan(30000);
  });
});

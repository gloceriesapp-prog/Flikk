import { dehydrate, type DehydratedState, type Query, type QueryClient } from '@tanstack/react-query';

function bytes(value: string) {
  let count = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    if (c < 128) count++;
    else if (c < 2048) count += 2;
    else if (c >= 0xd800 && c <= 0xdbff && value.charCodeAt(i + 1) >= 0xdc00 && value.charCodeAt(i + 1) <= 0xdfff) { count += 4; i++; }
    else count += 3;
  }
  return count;
}
function boundedPageData(data: unknown): unknown {
  if (!data || typeof data !== 'object') return data;
  const value = data as { pages?: unknown[]; pageParams?: unknown[] };
  return Array.isArray(value.pages) && Array.isArray(value.pageParams)
    ? { ...value, pages: value.pages.slice(0, 2), pageParams: value.pageParams.slice(0, 2) } : data;
}
type Encoded = { data: unknown; updatedAt: number; json: string | null; bytes: number };

// Keep a useful bounded snapshot instead of deleting the entire offline cache
// once one large visited collection pushes it over AsyncStorage's row limit.
export function createCatalogueSnapshotEncoder(maxBytes: number, shouldPersistQuery: (query: Query) => boolean) {
  let previous = new Map<string, Encoded>();
  return (client: QueryClient, buster: string, savedAt: number) => {
    const state = dehydrate(client, { shouldDehydrateQuery: shouldPersistQuery });
    const queries: DehydratedState['queries'] = state.queries.sort((a, b) => {
      const core = (q: typeof a) => ['nearest-store', 'nearby-stores'].includes(String(q.queryKey[1])) || q.queryKey[0] !== 'home' ? 1 : 0;
      return core(b) - core(a) || b.state.dataUpdatedAt - a.state.dataUpdatedAt;
    });
    const prefix = `{"buster":${JSON.stringify(buster)},"savedAt":${savedAt},"state":{"mutations":[],"queries":[`;
    const suffix = ']}}';
    let used = bytes(prefix + suffix);
    const selected: string[] = [];
    const next = new Map<string, Encoded>();
    for (const query of queries) {
      let entry = previous.get(query.queryHash);
      if (!entry || entry.data !== query.state.data || entry.updatedAt !== query.state.dataUpdatedAt) {
        const json = JSON.stringify({ ...query, state: { ...query.state, data: boundedPageData(query.state.data), fetchStatus: 'idle' } });
        const size = bytes(json);
        entry = { data: query.state.data, updatedAt: query.state.dataUpdatedAt, bytes: size, json: size <= maxBytes ? json : null };
      }
      if (entry.json && used + entry.bytes + (selected.length ? 1 : 0) <= maxBytes) {
        used += entry.bytes + (selected.length ? 1 : 0);
        selected.push(entry.json);
        next.set(query.queryHash, entry);
      } else if (entry.json === null && next.size < 64) next.set(query.queryHash, entry);
    }
    previous = next;
    return prefix + selected.join(',') + suffix;
  };
}

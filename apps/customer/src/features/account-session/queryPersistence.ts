import { defaultShouldDehydrateQuery, hydrate, type DehydratedState, type Query, type QueryClient } from '@tanstack/react-query';
import { createCatalogueSnapshotEncoder } from './catalogueSnapshot';
// Offline cold start: public catalogue queries are saved to device storage so
// a launch with no network paints the last Home/catalogue (under the
// OfflineBanner) instead of a blank "Finding shops" screen. Hand-rolled on
// react-query's own dehydrate/hydrate rather than the persist-client packages:
// the account QueryClient is replaced on every account change (accountCache),
// which a provider-level persister doesn't model, and this is ~40 lines.
//
// Storage is injected (App.tsx passes AsyncStorage) so accountCache stays
// loadable from backend's node tests without a native module.
export interface PersistStorage {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
}
const STORAGE_KEY = 'gloceries.query-cache';
// A week-old catalogue still paints Home at once; every restored query is
// already stale (staleTime 60 s), so it refetches in the background.
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
// Android AsyncStorage can't read back a value over ~2 MB; skip such a write.
const MAX_BYTES = 1_500_000;
const SAVE_THROTTLE_MS = 1000;
// Allowlist by query-key root: public, read-mostly catalogue only. Never cart,
// checkout quotes, payments, orders, addresses, profile or anything keyed by
// customer id. 'home' includes the nearest-store lookup Home gates on.
const PERSISTED_ROOTS = new Set(['home', 'home-content', 'home-tabs', 'category-sections', 'inventory-zone', 'store-list', 'app-config']);
export function shouldPersistQuery(query: Query): boolean {
    return PERSISTED_ROOTS.has(String(query.queryKey[0])) && defaultShouldDehydrateQuery(query);
}
interface Saved { buster: string; savedAt: number; state: DehydratedState }
export function createQueryPersistence(storage: PersistStorage, buster: string, now: () => number = Date.now) {
    // Every storage op runs in call order, so a discard queued before the
    // next account's restore can never be overtaken by it.
    let chain: Promise<unknown> = Promise.resolve();
    const run = (op: () => Promise<unknown>) => { chain = chain.then(op).catch(() => { /* Persistence is best-effort; the network still works. */ }); return chain; };
    let detach = () => { };
    return {
        attach(client: QueryClient): Promise<unknown> {
            detach();
            const encode = createCatalogueSnapshotEncoder(MAX_BYTES, shouldPersistQuery);
            let attached = true;
            let timer: ReturnType<typeof setTimeout> | undefined;
            let unsubscribe = () => { };
            const save = () => {
                timer = undefined;
                if (!attached) return;
                void run(async () => {
                    const value = encode(client, buster, now());
                    await storage.setItem(STORAGE_KEY, value);
                });
            };
            detach = () => { attached = false; clearTimeout(timer); unsubscribe(); };
            return run(async () => {
                try {
                    const raw = await storage.getItem(STORAGE_KEY);
                    const saved = raw ? JSON.parse(raw) as Saved : null;
                    // hydrate keeps whichever copy is newer, so a fetch that
                    // already landed is never overwritten by the saved one.
                    if (attached && saved?.buster === buster && Number.isFinite(saved.savedAt)
                        && now() >= saved.savedAt && now() - saved.savedAt < MAX_AGE_MS
                        && Array.isArray(saved.state?.queries)) {
                        // Recheck the allowlist on restore too. Ignore unknown/private cache entries
                        // from older app/OTA schemas and never restore pending mutations.
                        hydrate(client, { mutations: [], queries: saved.state.queries.filter((query) =>
                            Array.isArray(query.queryKey) && PERSISTED_ROOTS.has(String(query.queryKey[0]))
                            && query.state?.status === 'success') });
                    }
                } catch { /* Unreadable snapshot: start cold; the next save replaces it. */ }
                if (!attached) return;
                // Subscribe only after restoring: an early save while offline
                // would overwrite the good snapshot with an empty cache.
                // Save only when a saved (allowlisted) query gets new data. Every
                // other cache event (a screen mounting or unmounting, a fetch
                // starting, a private query) would re-serialise the whole
                // catalogue snapshot, several MB, on every scroll and screen
                // change, which drove the app's out-of-memory crashes.
                unsubscribe = client.getQueryCache().subscribe((event) => {
                    if (event.type !== 'updated' || event.action.type !== 'success' || !shouldPersistQuery(event.query)) return;
                    timer ??= setTimeout(save, SAVE_THROTTLE_MS);
                });
            });
        },
        // Account reset: stop saving the outgoing client and wipe its snapshot.
        discard(): Promise<unknown> {
            detach();
            return run(() => storage.removeItem(STORAGE_KEY));
        },
    };
}
export type QueryPersistence = ReturnType<typeof createQueryPersistence>;

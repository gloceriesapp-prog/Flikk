import type { Query, QueryCache } from '@tanstack/react-query';

const HOME_KEYS = new Set(['home', 'home-tabs', 'home-content', 'app-config', 'sweets-catalogue', 'seasonal-section', 'festival-section', 'popular-brands']);
const screens = new Map<string, { hashes: string[]; usedAt: number }>();
const MAX_SCREENS = 24;
const MAX_AGE_MS = 30 * 60_000;
export function isHomeQuery(query: Query) {
  return HOME_KEYS.has(String(query.queryKey[0])) && query.isActive();
}
export function isInitialHomeQuery(query: Query) {
  return isHomeQuery(query) && query.state.data === undefined;
}
// Readiness never outlives the actual cached records. Scope includes account,
// session epoch, exact delivery coordinates and destination; no disk persistence.
export function reuseHomeScreen(scope: string, cache: QueryCache): boolean {
  const entry = screens.get(scope);
  if (!entry) return false;
  if (Date.now() - entry.usedAt > MAX_AGE_MS || entry.hashes.some(hash => cache.get(hash)?.state.data === undefined)) {
    screens.delete(scope);
    return false;
  }
  screens.delete(scope);
  screens.set(scope, { ...entry, usedAt: Date.now() });
  return true;
}
/** Non-mutating check used by HomeScreen to skip the skeleton teardown/remount
 * cycle when navigating back to an already-loaded destination. */
export function hasWarmHomeScreen(scope: string, cache: QueryCache): boolean {
  const entry = screens.get(scope);
  if (!entry || entry.hashes.length === 0) return false;
  if (Date.now() - entry.usedAt > MAX_AGE_MS) return false;
  return entry.hashes.every(hash => cache.get(hash)?.state.data !== undefined);
}
export function rememberHomeScreen(scope: string, cache: QueryCache) {
  const queries = cache.getAll().filter(isHomeQuery);
  if (queries.some(query => query.state.data === undefined && query.state.status === 'error')) return;
  screens.delete(scope);
  screens.set(scope, { hashes: queries.filter(query => query.state.data !== undefined).map(query => query.queryHash), usedAt: Date.now() });
  while (screens.size > MAX_SCREENS) screens.delete(screens.keys().next().value!);
}
export function clearHomeReadinessCache() { screens.clear(); }

export function homeReadinessScope({ accountId, sessionEpoch, latitude, longitude, destination }: {
  accountId: string | null; sessionEpoch: number; latitude?: number; longitude?: number; destination: string;
}) {
  return JSON.stringify([accountId ?? 'guest', sessionEpoch, latitude, longitude, destination]);
}

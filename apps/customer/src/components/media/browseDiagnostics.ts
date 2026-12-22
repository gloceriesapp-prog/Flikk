// Opt-in development counters only. No URLs, customer data, headers or payloads
// are exposed. Enable through the debugger before a controlled scroll trace.
interface Metrics { enabled: boolean; requests: number; duplicateConcurrent: number; maxConcurrent: number; active: number; images: { memory: number; disk: number; none: number } }
const scope = globalThis as typeof globalThis & { __GLOCERIES_BROWSE_PERF__?: Metrics };
if (__DEV__) scope.__GLOCERIES_BROWSE_PERF__ ??= { enabled: false, requests: 0, duplicateConcurrent: 0, maxConcurrent: 0, active: 0, images: { memory: 0, disk: 0, none: 0 } };
const inFlight = new Map<string, number>();
export const imageDiagnosticsEnabled = () => __DEV__ && scope.__GLOCERIES_BROWSE_PERF__?.enabled === true;
export function recordImageCache(cache: 'memory' | 'disk' | 'none') {
  const metrics = scope.__GLOCERIES_BROWSE_PERF__;
  if (__DEV__ && metrics?.enabled) metrics.images[cache]++;
}
export function trackBrowseRequest(key: string) {
  const metrics = scope.__GLOCERIES_BROWSE_PERF__;
  if (!__DEV__ || !metrics?.enabled) return;
  const count = inFlight.get(key) ?? 0;
  if (count) metrics.duplicateConcurrent++;
  inFlight.set(key, count + 1);
  metrics.requests++; metrics.active++;
  metrics.maxConcurrent = Math.max(metrics.maxConcurrent, metrics.active);
  return () => {
    const remaining = (inFlight.get(key) ?? 1) - 1;
    if (remaining) inFlight.set(key, remaining); else inFlight.delete(key);
    metrics.active--;
  };
}

# Home browse caching and preloading

Coverage and the nearby-store shelf share `nearbyStoresQuery`: one coordinate-scoped request, one-minute freshness, and 30-minute retention. Each observer selects its own view of the same result. A cached result renders immediately; stale results and realtime invalidations still refresh. Errors remain retryable and an empty response remains unserviceable.

Background warming waits 1.5–2 seconds behind Home's first paint. It prepares at most two nearby shops and two enabled tabs, with a hard budget of four sequential reads per run. It skips cached previews, makes no background retries, and stops after an error, a location change, backgrounding, unmount, or going offline. Cellular/expensive connections skip speculative background work.

Pressing a category starts intent warming for that exact managed tab (two reads maximum; one on an expensive connection). `inventoryPreviewQuery` supplies the same keys, endpoint and cache policy used by the visible screen, so a prefetch and screen visit share the in-flight request. Only unmetered intent warming queues up to eight first-screen main photos through the existing adaptive disk-image queue; ownership expires after 15 seconds. Full catalogue pages remain paginated and demand-loaded. Cached shop products paint while other shops load, rather than hiding usable data behind a full loading state.

Editing only the address label or source does not reset browse queries or reject an otherwise valid response. Exact coordinate changes still reset location-dependent assortment, discovery and search, while preserving global Home layouts and copy. Coordinate comparisons are exact, never rounded across service boundaries. Existing scoped stock invalidation, account cache isolation, offline snapshots and server-side checkout price/stock checks remain authoritative.

Verification: customer TypeScript/ESLint and focused tests for address edits/moves, progressive cached rendering, bounded warm-up, foreground/prefetch request reuse, shared discovery, scoped inventory invalidation and backend read coalescing. These tests measure request counts and cache behaviour, not release-build startup time or device FPS.

## Initial screen readiness

The temporary root preview has been removed. `HomeFeedReadiness` mounts the actual feed beneath its loading cover, observes only active Home queries without cached data, and waits for layout plus the first twelve distinct mounted image sources. `AppImage` releases each image on load, error, source change or unmount. This uses existing requests; speculative prefetches and cached background refreshes never gate the page.

When content is ready, the cover fades away and scrolling is enabled. Header controls stay available. Data can wait at most ten seconds before Retry / Show available content are offered; pictures have a two-second maximum wait after data settles. Failed images retain their normal placeholders. Remaining offscreen sections keep virtualisation and lookahead loading. Exact delivery-coordinate changes reset readiness; ordinary cache refreshes do not hide an already revealed screen.

## Returning to a loaded tab

`homeReadinessCache.ts` remembers completed screens by account, session epoch, exact delivery coordinates and destination. On a return visit it skips the cover immediately only while the underlying query records still exist. Fresh queries reuse their current 60-second (or feature-specific) freshness window, without another fetch. Stale records stay visible while existing query policies refresh them in the background. Native image disk caching also remains in place.

Only readiness metadata is retained, capped at 24 screens and 30 minutes of inactivity; inactive feeds remain unmounted. Query eviction, account/session changes or an actual address move require a new readiness check. No new backend endpoint, periodic polling or persisted duplicate catalogue is introduced.

Home never shows the animated Iconly row. Every Home loading state (app opening, the serviceability check, the first feed, unloaded tab destinations and the switching placeholder) uses `HomeTabSkeleton`: the Home-shaped `ScreenSkeleton` layout on white. Returning to a ready cached destination still skips both loaders. Completing or leaving the opening feed ends startup loading for that mounted Home screen.

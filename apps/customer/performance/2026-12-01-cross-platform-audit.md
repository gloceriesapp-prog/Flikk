# Customer performance audit - 1 December 2026

Status: shared improvements implemented; release frame-rate acceptance is not certified.

## Scope and evidence

Audited Home's section/rail virtualizers, product galleries and cart subscriptions;
category, collection, search, brand and store grids; React Query preview/infinite
queries; persistence; image upload/CDN/recovery paths; backend short caching,
collection hydration, cursor SQL and browse indexes. No production database was
changed and no customer orders were created.

Devices: OnePlus CPH2381, Android 14, display supporting 120 Hz; iPhone 17 Pro,
iOS 27.2.1. Both were inspected/profiled using their existing development builds.
The Android app is debuggable. React commit time is not native FPS. Replays have
live inventory, different mounted-card counts and development/profiler overhead;
they are diagnostic samples, not controlled release A/B results.

## Findings and implemented changes

1. **Oversized icon entry point.** 87 source files reached the 6,280,655-byte
   Hugeicons entry point; the 68 used direct modules total 60,322 source bytes.
   A package-specific Babel rewrite now uses its public per-icon exports.
   Tests compare every used icon's artwork with its original named export.
2. **Viewport changes rebuilt SVG galleries.** A prefetch hook consumed priority
   context inside the memoized gallery. Moving that subscription to a tiny
   non-visual child removed the recorded context-driven gallery renders.
3. **Heavy presentational wrappers.** Gallery/control JSX now uses React's direct
   runtime and native styles rather than NativeWind wrappers for these hot paths.
   Existing shape, blue control, glyph geometry, font and 44px hit target remain.
   Cart/variant/image tests pass. Android disconnected before this last targeted
   render-wrapper change could receive its own physical follow-up trace.
4. **Grid image requests started too late.** Category, collection, search, store
   and brand grids now share bounded image look-ahead and visible-image priority,
   extending the existing Home/rail implementation.
5. **Pagination relied on end proximity.** Grid viewability requests once per
   loaded frontier before reaching its end. Parents retain cursor/error/in-flight
   guards. Explicit retries remain available; failures do not start a retry loop.
   No page-size increase or per-card API was introduced.
6. **Unnecessary mapped-data replacements.** Category/store/collection mapping is
   retained while query page data is unchanged; fetching/viewability updates no
   longer rebuild every mapped Product. IDs deduplicate appended products.
   Category requests now consume Query's cancellation signal.
7. **One prefetch policy for all conditions.** Direction changes warm the earlier
   window; fast viewability movement expands the bounded look-ahead. Metered or
   low-memory conditions reduce concurrency to one, pending work to 12 and skip
   secondary gallery photos. Normal limits remain two/32. Background/offline
   pauses scheduling, old pending windows are replaceable, and the remembered
   result set remains bounded. Existing native memory/disk caching is preserved.
8. **Oversized persistence deleted the entire offline cache.** The new encoder
   retains useful queries within the UTF-8 byte budget and saves only the first
   two pages of long collections. It reuses unchanged serialized entries. This
   does not trim the live query data or move an active scroll position. Private
   queries/mutations remain excluded and account-reset invalidation is retained.
9. **Missing measurement hooks.** Added opt-in development-only numeric counters
   for public GETs, duplicate concurrent requests and native image cache types.
   Disabled by default; no URLs, headers, payloads or customer data are exposed.

## Measured results

| Metric | Before | Follow-up | Interpretation |
|---|---:|---:|---|
| Minified iOS JS bundle | 13,583,874 bytes | 7,013,346 bytes | 48.4% smaller; same export settings, icon-import change |
| Android optimized minified JS | Not captured | 7,025,431 bytes | Production-JS compilation passed |
| Gallery context-triggered renders in recorded scroll | 11 | 0 | Directly verified cause removed |
| Gallery average self time | 7.8 ms / 25 renders / 14 instances | 5.6 ms / 21 renders / 14 instances | Diagnostic development comparison |
| Ten-gesture Android React trace | 29 commits / 3,763 ms / worst 892 ms | Intermediate: 50 / 3,581 / worst 644 ms | Live content and mount counts differ; not an FPS claim |
| Later Android development trace | -- | 35 commits / 4,306 ms / worst 1,019 ms / 21 gallery instances | Large mounts remain; acceptance target not met |
| Native Android frame durations | p50 19 ms / p95 57 ms | Later: p50 19 ms / p95 117 ms | No overall frame-time improvement established |
| Android deadline misses | 220/402 (54.73%) | Later: 182/323 (56.35%) | Device supports 120 Hz; debug data, not stable 60 FPS |
| Android PSS | 1,366,361 KB | Later: 1,130,111 KB | Different process/cache lifetime; not a verified memory reduction |
| Android warm-scroll image loads | Not instrumented | 36 memory + 4 disk + 0 uncached | 40/40 cached load events in this sample; not a global CDN hit rate |
| iPhone warm-scroll image loads | Not instrumented | 6 memory + 4 disk + 0 uncached | 10/10 cached load events in this sample |
| Public requests / concurrent duplicates | No matched baseline | Android: 1 / 0; iPhone: 2 / 0 | Observed windows only; no percentage backend-load reduction claimed |
| iPhone React scroll trace | Not captured | 39 commits / 645 ms / worst 172 ms over 11 s | Development trace; native iOS FPS not measured |

The 12,000-product test uses an in-memory source to verify bounded warming and
page-frontier scheduling. It is not a claim that 12,000 live products were loaded
or performance-tested from production.

## Backend and image delivery audit

Existing server GET caching already coalesces canonical-URL requests, caps memory
at 32 MB/1,000 entries, limits followers/leaders and invalidates in-flight writes
when stock changes. Collection reads select bounded IDs with keyset cursors and
hydrate bounded batches; migrations include approved store/product and taxonomy
indexes. These safeguards were retained rather than replaced without evidence.
Four targeted backend suites passed 38 tests. Live EXPLAIN ANALYZE, production
cache-hit telemetry and database/load measurements were not collected.

Uploads already encode product frames and immutable public WebP objects. Card
bitmaps use early native downscaling, but device-specific **network** image
variants are still an unresolved delivery requirement. A public HEAD probe of the
existing URL and a possible CDN transform URL returned 403 from this environment;
that does not establish that the mobile CDN is broken. Transform support was not
assumed, and speculative image URLs were not shipped. No backend image proxy or
extra per-image database request was added to shift load to the API.

## Validation and limits

- Customer: full run passed 147 suites / 676 tests. The subsequent rendering-only
  change passed 21 focused tests; TypeScript and targeted ESLint pass.
- Backend: four relevant suites / 38 tests passed.
- Both production JavaScript platform exports passed before the final
  rendering-only change; final platform re-exports are recorded below.
- On physical iPhone: scrolling, sticky curved search/categories, artwork and
  runtime error inspection verified. Physical Android: scroll/tab flows, images,
  runtime error inspection and repeated traces verified before disconnection.
- Preserved UI/card layout and existing stock/price/variant/checkout rules. No
  checkout/payment request was exercised as a performance test.
- Metered/offline/low-memory policies and failure recovery were unit-tested;
  network shaping and sustained hardware memory-pressure sessions were not run.
- No native release APK was produced. The isolated .perf build hit Gradle setup
  issues, then required a second NDK and approached disk exhaustion. It was
  stopped before filling the Mac; only this task's new NDK/Gradle downloads were
  removed. Minified JS export is not a substitute for native release testing.
- Android disconnected before the last gallery/control wrapper trace. Remaining
  acceptance work requires reconnecting Android and enough native-build space.
- Category switching currently resets its Home feed; restoring scroll positions
  across different categories is still a separate unresolved acceptance item.
- Full Home preview grids can still mount multiple cards together. Further
  splitting must preserve their themed section wrappers and needs release traces.

## Disk-space work

Removed inactive-checkout Customer dependencies/Pods and disposable browser and
unused downloaded-installer caches. Source, active dependency trees, signing
material, release archives and personal files were preserved. Cleanup reclaimed
about 6.3 GB before temporary build downloads; after cancelling and cleaning those
downloads, the measured available space briefly reached about 7.2 GB. A later check showed 3.6 GB available while macOS reported about 23.9 GB of swap in use. The task-owned Metro server was restarted with two workers to reduce its contribution to memory pressure. No swap files were manually deleted.

## Artifacts and reproduction

Session evidence remains in /private/tmp: flikk-scroll-baseline-react.json,
flikk-gallery-optimized-react.json, flikk-final-android-react.json,
flikk-ios-optimized-react.json, flikk-baseline-gfx.txt, flikk-gallery-gfx.txt,
flikk-final-gfx.txt, flikk-final-memory.txt, flikk-final-android-counters.json,
flikk-final-ios-counters.json and flikk-performance-build/*.log / *.jsbundle.
The attempted flikk-style-optimized trace failed after USB disconnect; it must
not be used as new measurement evidence.

Relevant primary references:
- Expo Image cache, priority and native resizing: https://docs.expo.dev/versions/latest/sdk/image/
- FlashList recycling/performance: https://shopify.github.io/flash-list/docs/fundamentals/performance/
- CDN transform URLs require configured support: https://developers.cloudflare.com/images/optimization/transformations/url/

## Files changed

- `apps/customer/__tests__/adaptiveImageLoading.test.ts`
- `apps/customer/__tests__/catalogueSnapshot.test.ts`
- `apps/customer/__tests__/directIconImports.test.ts`
- `apps/customer/__tests__/imageLookahead.test.tsx`
- `apps/customer/__tests__/productListLoading.test.tsx`
- `apps/customer/babel.config.js`
- `apps/customer/scripts/babel-direct-icons.cjs`
- `apps/customer/src/api/client.ts`
- `apps/customer/src/components/AppImage.tsx`
- `apps/customer/src/components/media/ImageWarmQueue.ts`
- `apps/customer/src/components/media/browseDiagnostics.ts`
- `apps/customer/src/components/media/imageLoadingPolicy.ts`
- `apps/customer/src/components/media/imageWarmService.ts`
- `apps/customer/src/components/media/useImageLookahead.ts`
- `apps/customer/src/components/media/useProductListLoading.ts`
- `apps/customer/src/features/account-session/catalogueSnapshot.ts`
- `apps/customer/src/features/account-session/queryPersistence.ts`
- `apps/customer/src/screens/categories/BrandProductsScreen.tsx`
- `apps/customer/src/screens/category-detail/CategoryDetailScreen.tsx`
- `apps/customer/src/screens/category-detail/components/CategoryProductPane.tsx`
- `apps/customer/src/screens/category-detail/useRealCategoryDetail.ts`
- `apps/customer/src/screens/home/content/HomeContentCollectionScreen.tsx`
- `apps/customer/src/screens/home/content/useCollectionInventory.ts`
- `apps/customer/src/screens/home/products/ProductCardCartControl.tsx`
- `apps/customer/src/screens/home/products/image-area/NotchedProductGallery.tsx`
- `apps/customer/src/screens/search/SearchScreen.tsx`
- `apps/customer/src/screens/store-detail/StoreDetailScreen.tsx`
- `apps/customer/src/screens/store-detail/useStoreProducts.ts`

Final android minified JavaScript export: 7025504 bytes.

Final ios minified JavaScript export: 7013989 bytes.


## Reconnected Android follow-up

The OnePlus CPH2381 was reconnected and authorized over ADB. The local
customer app was opened against the Flikk-local Metro checkout at 8ea3f822.
This provides the physical follow-up for the gallery/control rendering change.

- Ten gestures (five down, five up, 550 ms each), with React profiling enabled:
  77 commits, 3,297 ms total render work, worst commit 590 ms. The worst commit
  mounted 466 components. A later commit mounted 159; gallery self time averaged
  5.8 ms across 22 renders / 15 instances. This is not a controlled release A/B.
- Native frame sample after resetting gfxinfo: 932 frames, 224 deadline misses
  (24.03%), p50 16 ms, p95 53 ms, p99 150 ms. Capture includes profiler and
  collection overhead; no stable 60 FPS or release acceptance is claimed.
- During the scroll window: 11 image loads from memory, 12 from disk, zero
  uncached load events; three public GETs, zero duplicate concurrent requests,
  maximum concurrency three, zero active at collection. Counters disabled after
  testing. This measures sampled load events, not global CDN performance.
- PSS: 1,116,580 KB, graphics 210,584 KB, swap PSS 254,082 KB in this debug
  process. Process lifetime/cache state differs from earlier samples.
- Separate Fresh -> Grocery -> All diagnostic trace: 48 commits, 9,518 ms render
  work; worst 2,534 ms, mounting 1,206 components. Section-level virtualization
  still leaves large section subtrees mounting together. Development profiler
  overhead is substantial; these numbers identify work, not tap-to-paint time.

A separate Android correctness regression was reproduced: after scrolling and
quick-category switching, the mode/delivery header remained invisible even with
shared scroll offset zero and measured height 114. The clip window and translated
header now explicitly retain distinct native views (`collapsable={false}`). After
restarting the local app with this change, repeated scroll-collapse/restore,
Fresh/Grocery/All and Gloceries/Udupi transitions retained the header controls.
Search/category/corner appearance stayed pinned when scrolled; search opened
successfully from that state. This fix does not address the remaining mount cost.

Pack-picker verification: plus opened selection rather than product details;
adding the 5 kg pack, incrementing, decrementing and removing it worked. The
cart bar appeared, and the original cart quantity was restored. No order or
payment was created. Runtime inspection found no mounted render errors before
the test. Focused header/control validation passed: two suites / five tests, Customer TypeScript and targeted ESLint.

Raw traces/screenshots were retained under `/private/tmp/flikk-reconnected-*`
and `/private/tmp/flikk-header-after-scroll-tabs.png` on the test Mac; temporary
artifacts are not durable CI baselines.


## Automated Android UI follow-up

A repeatable physical-device pass is saved as
`scripts/android-browse-visual-check.py`. It verifies selected route/tab state
before capture, covers Store's two modes, Home quick categories, scrolling and
header restoration, rejects Home quick categories on Store, and exercises search
from both pinned headers. It does not clear app data or create orders. Captures
require visual review; selector success alone is not an image-rendering test.

Reproduced and fixed:

- **Duplicate top-level destinations:** the device had nine retained routes,
  alternating Home/Store. React Navigation 7 plain `navigate()` appended another
  destination when it already existed below the active screen. Bottom navigation
  now pops to the original destination or opens it once, targeting the current
  stack. The actual device then reported `[Home, Store]` followed by `[Home]`.
  Router tests exercise 20 repeated cycles and cleanup of an old duplicated stack,
  preserving the original Home key. Cart state and product-detail routes remain
  separate from this destination selection.
- **Competing theme writes:** retained, unfocused Home screens could write the
  header tint; unmount cleanup could reset the active screen's tint. Only focused
  Home now publishes its category color, and unmount no longer resets another
  route's active header.
- **Blank restored header:** keeping `collapsable=false` alone was insufficient
  in the earlier follow-up. The native clipping window now keeps stable geometry;
  only the content translates. Both wrappers pass empty-space touches through.
  This supersedes the earlier zero-height-window fix.
- **Intermittent mixed header backgrounds:** the delivery row could retain its
  previous paint while the search surface changed. The real header surface now
  owns the animated tint; its animation layers use direct React JSX/native styles
  rather than CSS interop wrappers and an absolute background child. Six repeated
  settled Fresh/Grocery/All/Dairy transitions had matching sampled delivery/search
  background pixels. This is a settled-state check, not proof of every frame.
- **Store image scheduling:** removed the directory-wide parallel prefetch. The
  shared adaptive queue warms the first directory images while the promo header
  is visible, then follows viewability with a four-store look-ahead. Focused
  visible rows get high priority; hidden Store releases warming via low priority.

The automated warm-browse sample recorded 125 memory-cache image load events,
62 disk-cache events and zero uncached events; 13 public GETs, zero duplicate
concurrent GETs and maximum concurrency five. It finished idle, and diagnostics
were disabled. These are sampled events, not cold-network/CDN benchmarks.

Validation: full Customer suite passed 148 suites / 678 tests before the final
native-header rendering-only adjustment. That final adjustment passed four focused suites / seven tests, Customer
TypeScript and targeted ESLint, and repeated physical capture review. Release FPS certification and
network-size image variants remain outside this visual pass; no universal
zero-jank claim is made.

Example (use the session already bound to the intended phone):

```sh
python3 apps/customer/scripts/android-browse-visual-check.py \
  --serial ANDROID_SERIAL --session ANDROID_SESSION \
  --output /private/tmp/customer-browse-check
```

Local evidence directories: `/private/tmp/flikk-android-ui-verified`,
`/private/tmp/flikk-header-native-surface` and
`/private/tmp/flikk-android-ui-final-checked`. These are temporary Mac artifacts.


### Final transition staging and device interruption

A subsequent full pass still caught one early Grocery frame with the previous
header paint while the new shelf mounted. The latest change stages feed swaps
until 40 ms after the 220 ms tint transition, retains the existing shelf in the
meantime, cancels obsolete taps, and prevents hidden Home from mounting a newly
selected mode. `useSettledHomeContent` has tests for rapid intent replacement and
focus cancellation. This is a deliberate short transition boundary, not a claim
of faster network requests or a measured overall FPS improvement.

Final code validation: 149 Customer suites / 680 tests passed. The final physical
remeasurement of this staging change was interrupted by a call overlay and then
the Android USB connection disappeared. Its visual acceptance remains pending;
the earlier complete 12-capture pass and search checks apply to the preceding
rendering version. The automation now stops before taps/screenshots if another
app owns input, and waits for keyboard dismissal before scroll assertions.

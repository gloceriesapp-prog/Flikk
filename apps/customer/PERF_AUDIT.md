# Customer app performance audit (Phase 0)

Branch `claude/trusting-heisenberg-7a8oec` with `origin/main` (229e3715) merged in. Code-read audit plus live checks of `images.gloceries.com`. No device measurements yet: no low-end Android release build was available.

Status: OK = leave alone, ISSUE = fix, NOT SURE = needs a device.

## Ranked issues (highest user impact first)

1. **ISSUE: product tiles download 38–216 KB each.** Target is under 15 KB.
   - Every upload is one 800 px WebP: `apps/admin/src/lib/productImage.ts:92` (720×810) and `backend/src/utils/image.ts:27`.
   - There are no smaller sizes, and `AppImage.tsx:62` notes the problem.
   - Measured on live product images: 38,292, 56,470 and 216,156 bytes.
   - Cloudflare Image Transformations is not enabled (`/cdn-cgi/image/...` returns 404).
2. **ISSUE (small): the saved cache expires after 24 h** (`features/account-session/queryPersistence.ts` `MAX_AGE_MS`). A cold start after a day waits for the network.
3. **ISSUE (small): Devanagari fonts still load at startup.** `features/language/LocalizedText.tsx:18-21` loads them, but Hindi was removed in #286 and maps to English, so about 0.75 MB of font I/O is wasted.
4. **ISSUE (measurement): no "home ready" or "first product image" spans in Sentry.** Tracing is on at 10% (`observability/crashReporting.ts:29`), with the sanitizer on transactions.

## Images
- **OK: caching.** `cache-control: public, max-age=31536000, immutable`, and Cloudflare returns `HIT`. Keys are unique UUIDs (`packages/server-media/upload.cjs`).
- **OK: placeholder.** Product photos have their backgrounds removed. Cards draw a `#F9FAFB` fill under the photo (`image-area/NotchedProductGallery.tsx:53`) and `products.bg_color` exists. A blurhash of a cut-out on white adds nothing, so it's skipped.
- **OK: everything goes through `AppImage`.** Three exceptions, all fine:
  - `fresh/home-grown-nearby/HomeGrownHeaderImage.tsx:79` uses an SVG `<Image>` so it can apply a mask; it's one header image.
  - `LiveLocationPin` and `UpiAppLogo` use bundled assets.
- **OK: prefetch already exists.** See `prefetchImages`, `media/useImageLookahead.ts` and `ImageWarmQueue.ts`.
- **NOT SURE: card images sit inside an SVG `ForeignObject`** (`NotchedProductGallery.tsx:55`). Scroll cost needs a device trace.

## Data
- **OK: saved cache.** Home, catalogue, store list and app config are saved to AsyncStorage, versioned by app version, and the client is replaced when the account changes (`queryPersistence.ts`, `App.tsx:48`).
- **OK: freshness defaults.** `staleTime` is 60 s with 2 retries (`accountCache.ts:22`).
- **OK, no aggregated endpoint needed.** Home fires about 10–15 parallel `['home', …]` queries. They are all saved to disk and multiplexed over HTTP/2.
- **OK: ADD and quantity are instant.** The cart is a local persisted Zustand store.
- **OK: wishlist is optimistic with rollback** (`store/useWishlistStore.ts:38-53`).

## Lists
- **OK:** search results use FlashList with paging. Most ScrollView + `.map` cases are fixed or limited sets: home rails with `preview` or `limit`, filter sheets, sidebars, cart lines, address lists.
- **OK: cards don't re-render the list.** `ProductCardView` is memoized and reads one line's quantity with a selector (`ProductCardView.tsx:92,193`).
- **OK:** the screens that subscribe to the whole cart are cart and checkout screens, plus the CartBar.

## Rendering cost
- **OK: blur.** The Android Home header and bottom bar use a solid fill; blur is iOS-only. The store filter bar's blur does almost nothing on Android.
- **OK: animations.** Scroll animations use Reanimated (32 files); React Native's own `Animated` isn't used during scroll.

## Startup
- **OK: first paint waits for nothing.** It doesn't wait for fonts, and the splash hides on first layout (`App.tsx:103-111`).

## Phase 1: images (done in code)
- **Upload.** `packages/server-media/upload.cjs` writes `<id>-r.w160.webp` and `<id>-r.w400.webp` before the `<id>-r.webp` original, for the `products` and `stores` folders, when the caller passes `resize`. Admin and backend `publicImages.ts` pass a sharp resizer (WebP q75). A failed upload removes all three files.
- **App.**
  - `components/media/imageSizes.ts` picks the smallest copy covering the view's width × pixel ratio, allowing a 10% upscale.
  - `AppImage` uses it whenever the style has a numeric width, falls back to the original if the copy fails, then uses the existing API recovery.
  - The warm queue, `prefetchImages` and Home's ready prefetch warm the card-sized copy, matching what the cards display.
- **Old photos.** URLs without `-r` are untouched and keep the 800 px file.
- **Backfill.** `backend/scripts/backfill-image-sizes.mjs` is a dry run by default; `--apply` writes the R2 objects and updates the rows. Not run: waiting for "migrate it".
- **Cloudflare.** No rule needed. R2 objects already carry `public, max-age=31536000, immutable`, Cloudflare already returns `HIT` on images.gloceries.com, and every file name is a unique UUID.
- **Recovery path.** The backend `publicObjectKey` and the app's `publicImageFallback` now accept `-r` originals.

## Phases 2–4 (done in code)
- **Phase 2.** The saved catalogue is kept for 7 days instead of 24 hours (`queryPersistence.ts` `MAX_AGE_MS`, with a test).
  - Already fine, so unchanged: cache versioning, wipe on account change, instant ADD, and the wishlist's optimistic updates with rollback.
  - Skipped: an aggregated Home endpoint, because the saved cache and HTTP/2 already cover it.
- **Fonts.** The 4 Noto Sans Devanagari faces (about 0.75 MB) no longer load at startup, and their files are removed.
- **Phase 3.** No list, re-render, blur or animation changes: each was audited as OK (see above).
- **Phase 4.** Sentry records time to initial display for every screen (the navigation integration) and time to full display for Home (`<TimeToFullDisplay record={homeReady}>`). It's the same project at a 10% sample, with the sanitizer still applied to transactions.
  - Skipped: a separate "first product image" timing. Home's full display already waits for the store, and its first 6 photos are prefetched at that point.

## Measurements
- **Image bytes: measured** on 13 live product photos, resized exactly as the upload code does.

  | | Original (what tiles download today) | 400 px copy (card on a 3× phone) | 160 px copy (thumbnail) |
  |---|---|---|---|
  | Range | 22–430 KB | 7.7–28 KB | 2.0–7.0 KB |
  | Median | about 44 KB | about 14.4 KB | about 3.9 KB |

  A Home screen with about 12 product tiles drops from roughly 530 KB to roughly 175 KB once photos have copies.
- **Not measured yet:** cold start to usable Home, fps while scrolling, and time to ADD feedback. These need a low-end Android release build on a real phone, and none is connected to this Mac. The Sentry timings above will also report cold start and Home display from the field once the update ships.

## Needs the owner
1. **"migrate it"** to run `backend/scripts/backfill-image-sizes.mjs --apply`. It writes the R2 copies and updates `image_url` and the other photo columns. A dry run first lists the changes.
2. **A low-end Android phone** connected with USB debugging, for the release-build fps and startup numbers.
3. **Nothing in Cloudflare.** Images are already served with 1-year immutable caching.
4. **Deploys:** admin (Vercel blocked) and backend (GitHub Actions down) are needed before new uploads get copies. The app side ships by OTA and is harmless before then, because unsized URLs are untouched.

## Planned fixes
1. **Images, Phase 1:**
   - `uploadPublicImage` writes `<id>-r.w160.webp` and `<id>-r.w400.webp` next to `<id>-r.webp` for the product and store folders.
   - `AppImage` uses the smallest copy covering the on-screen width, only for `-r` URLs, and falls back to the original on error.
   - No database change.
   - A backfill script creates copies for existing images. It rewrites `image_url`, so it waits for "migrate it".
2. Raise the saved cache's maximum age to 7 days. The app still refreshes in the background.
3. Stop loading the Devanagari fonts.
4. Add Sentry spans for home ready and first image.
5. Before and after measurements on a low-end Android release build. This needs a test phone.

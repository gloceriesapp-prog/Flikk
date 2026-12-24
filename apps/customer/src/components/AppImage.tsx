import { useScreenImageReadiness } from './loading/ScreenImageReadiness';
// Every remote/product/store photo in this app should load through here,
// not react-native's own <Image> — expo-image gets three things RN's Image
// doesn't: persistent disk caching (plus memory where safe) so a photo already seen
// doesn't re-fetch on every screen revisit (Android has no HTTP image cache
// of its own the way iOS does — this is the fix for that, not just an iOS
// nicety), a fade-in transition instead of a hard pop-in, and — once a
// product/store row actually carries one — a blurhash placeholder instead
// of a blank tile while loading.
//
// Named export aliased to `Image` at every call site
// (`import { AppImage as Image } from '.../AppImage'`), specifically so
// swapping every screen over was a mechanical import-only change — existing
// `<Image source={...} resizeMode="..." />` JSX keeps working unchanged;
// `resizeMode` is translated to expo-image's own `contentFit` prop below
// instead of touching every call site's props.
//
// cssInterop registration is required, not optional — NativeWind only
// auto-patches react-native's own host components; a third-party component
// like expo-image's Image silently ignores `className` otherwise (same
// gotcha ProductDetailSheet.tsx's own note documents for BlurView).
//
// No `blurhash` prop wired up yet — that needs a real column
// (products.blurhash / stores.blurhash) generated at upload time, which
// doesn't exist on the backend yet. `placeholder` is left as an optional
// pass-through so a screen CAN supply one today (a plain color, e.g. the
// product's own bgColor) and the real per-image blurhash can drop in later
// with no call-site changes.

import { Image as ExpoImage, type ImageProps as ExpoImageProps, type ImageContentFit } from 'expo-image';
import { cssInterop } from 'nativewind';
import { useContext, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { API_BASE_URL } from '../api/baseUrl';
import { ImageRequestPriorityContext } from './media/ImageRequestPriority';
import { publicImageFallback } from './media/publicImageFallback';
import { cardImageUri, sizedImageUri, styleWidth } from './media/imageSizes';
import { imageDiagnosticsEnabled, recordImageCache } from './media/browseDiagnostics';

cssInterop(ExpoImage, { className: 'style' });

// Decoded photos (800x800 product WebP is ~2.6 MB each in RAM) pile up in
// expo-image's memory cache across a long browse. When the OS warns that
// memory is low, drop the decoded copies (they reload from disk instantly)
// instead of letting iOS kill the app (Sentry CUSTOMER-APP-4/-5).
AppState.addEventListener('memoryWarning', () => { void ExpoImage.clearMemoryCache(); });
// iOS also ends apps that sit in the background with a large footprint (one
// was ended at 1.3 GB). Going to the background drops the decoded copies too.
AppState.addEventListener('change', (state) => { if (state === 'background') void ExpoImage.clearMemoryCache(); });

let lastMemoryTrimAt = 0;
/**
 * Throttled trim of decoded in-memory bitmaps while preserving the warm disk
 * cache. Called on Android destination switches so multi-tab browsing does not
 * accumulate hundreds of MB of Native Heap / SwapPss.
 */
export function trimImageMemoryCache(minIntervalMs = 20_000): void {
  if (Platform.OS !== 'android') return;
  const now = Date.now();
  if (now - lastMemoryTrimAt < minIntervalMs) return;
  lastMemoryTrimAt = now;
  void ExpoImage.clearMemoryCache();
}

const RESIZE_MODE_TO_CONTENT_FIT = {
  cover: 'cover',
  contain: 'contain',
  stretch: 'fill',
  center: 'scale-down',
  // expo-image has no tiling concept — nothing in this app relies on
  // resizeMode="repeat" actually tiling, so this is the closest fit.
  repeat: 'cover',
} as const satisfies Record<string, ImageContentFit>;

interface Props extends Omit<ExpoImageProps, 'contentFit'> {
  resizeMode?: keyof typeof RESIZE_MODE_TO_CONTENT_FIT;
  contentFit?: ImageContentFit;
  /** Optional layout width hint (dp) for `width: '100%'` views so thumbnail sizing picks w160/w400 instead of 800px originals. */
  hintWidthDp?: number;
}

// Newer product/store uploads have 160px and 400px copies, picked here from
// the view's width (media/imageSizes.ts); older ones are one 800px WebP, so
// for those the saving has to happen at decode. Android's Glide already decodes to the
// view's size; iOS decodes the full 800x800 bitmap (~2.6 MB) and keeps that in
// its memory cache unless enforceEarlyResizing asks SDWebImage for a
// view-sized thumbnail (cached under its own size key). On by default because
// nearly every image is a small tile; pass false for a view that animates its
// size, where an early-resized bitmap would look soft once it grows.
export function AppImage({ resizeMode, contentFit, hintWidthDp, transition = 200, cachePolicy, recyclingKey, enforceEarlyResizing = true, priority, onError, onLoad, ...props }: Props) {
  // iOS can reuse a small early-resized decode under a larger view's key
  // when the original URL is queried from memory (expo/expo#54408).
  // Disk-only keeps original-byte prefetching useful and decodes for this
  // view's physical pixel size, without retaining full-size bitmaps in RAM.
  // Android keeps Glide's memory cache; callers can still opt out explicitly.
  const resolvedCachePolicy = cachePolicy ?? (Platform.OS === 'ios' && enforceEarlyResizing ? 'disk' : 'memory-disk');
  const inheritedPriority = useContext(ImageRequestPriorityContext);
  const source = props.source;
  const uri = typeof source === 'string' ? source : source && typeof source === 'object' && !Array.isArray(source) && 'uri' in source ? source.uri : undefined;
  const [failedUri, setFailedUri] = useState<string>();
  const [failedSize, setFailedSize] = useState<string>();
  // A missing copy falls back to the original, then to API recovery below.
  const sized = sizedImageUri(uri, styleWidth(props.style) ?? hintWidthDp);
  const usingSize = Boolean(sized && sized !== uri && failedSize !== sized);
  const fallback = publicImageFallback(uri, API_BASE_URL);
  const recovering = Boolean(uri && failedUri === uri && fallback);
  const displayedUri = recovering ? fallback : usingSize ? sized : uri;
  const settleScreenImage = useScreenImageReadiness(displayedUri);
  return (
    // No `key` here: remounting per URI would throw away the native view each
    // time a FlashList cell is recycled. recyclingKey clears the old pixels
    // instead, and the fallback swap is a plain source change.
    <ExpoImage
      contentFit={contentFit ?? (resizeMode ? RESIZE_MODE_TO_CONTENT_FIT[resizeMode] : 'cover')}
      transition={transition}
      priority={priority ?? inheritedPriority}
      cachePolicy={resolvedCachePolicy}
      recyclingKey={recyclingKey ?? displayedUri}
      enforceEarlyResizing={enforceEarlyResizing}
      {...props}
      onLoad={event => { settleScreenImage(); if (imageDiagnosticsEnabled()) recordImageCache(event.cacheType); onLoad?.(event); }}
      source={recovering ? { uri: fallback } : usingSize && source && typeof source === 'object' && !Array.isArray(source) ? { ...source, uri: sized } : usingSize ? { uri: sized } : source}
      // R2 uploads are WebP. Use expo-image's libwebp decoder consistently
      // instead of depending on the iOS system codec's format support.
      useAppleWebpCodec={props.useAppleWebpCodec ?? false}
      onError={event => {
        settleScreenImage();
        if (usingSize) { setFailedSize(sized); return; }
        if (fallback && !recovering && uri) {
          setFailedUri(uri);
          if (__DEV__) console.warn('[AppImage] Public image failed; trying API recovery.', event.error);
          return;
        }
        onError?.(event);
      }}
    />
  );
}

// Warms expo-image's disk cache for URLs the user hasn't tapped
// into view yet — e.g. ProductCard.tsx calling this for a product's
// "similar products" photos as soon as that query resolves, well before
// the detail sheet (which is what actually renders them) ever mounts. A
// no-op for anything already cached; fire-and-forget, no loading state to
// track since nothing here is rendered directly. Disk only: warming the
// memory cache would decode every photo into RAM before it is ever shown.
export function prefetchImages(uris: (string | undefined)[]) {
  const real = uris.filter((uri): uri is string => Boolean(uri)).map(cardImageUri);
  if (real.length > 0) void ExpoImage.prefetch([...new Set(real)], 'disk').catch(() => { /* Prefetch is optional; rendering can retry normally. */ });
}

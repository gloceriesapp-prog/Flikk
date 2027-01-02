import { useCallback, useState } from 'react';

// Every header banner is this shape: 1080 × 384 artwork, full width, so the
// height follows the screen (128 dp on a 360 dp phone). Other shapes are cut to fit.
export const HEADER_BANNER_RATIO = 1080 / 384;

const ratios = new Map<string, number>();
const CACHE_LIMIT = 64;
export function bannerImageRatio(width?: number, height?: number): number | undefined {
  if (width == null || height == null || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return undefined;
  const ratio = width / height;
  return Number.isFinite(ratio) && ratio > 0 ? ratio : undefined;
}

// Width stays 100% of the available device surface. Native aspectRatio then
// computes height = width × originalHeight / originalWidth, including rotation.
// Read dimensions from the existing image load; no second network request.
export function useBannerImageLayout(sourceKey: string | undefined, fallbackRatio = 2.7) {
  const [measured, setMeasured] = useState<{ key: string | undefined; ratio: number }>();
  const aspectRatio = (measured && measured.key === sourceKey ? measured.ratio : sourceKey ? ratios.get(sourceKey) : undefined) ?? fallbackRatio;
  const onLoad = useCallback((event: { source: { width?: number; height?: number } }) => {
    const ratio = bannerImageRatio(event.source.width, event.source.height);
    if (!ratio) return;
    if (sourceKey) {
      if (ratios.size >= CACHE_LIMIT && !ratios.has(sourceKey)) ratios.delete(ratios.keys().next().value!);
      ratios.set(sourceKey, ratio);
    }
    setMeasured(previous => previous && previous.key === sourceKey && previous.ratio === ratio ? previous : { key: sourceKey, ratio });
  }, [sourceKey]);
  return { aspectRatio, onLoad };
}

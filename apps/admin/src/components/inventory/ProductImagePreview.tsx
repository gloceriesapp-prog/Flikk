'use client';

import { useState } from 'react';
import { productShadowLayers } from '@/lib/productShadow';

// A product photo exactly as the customer app draws it: a box of the app's
// size and background, the shadow behind (when showShadow), then the photo
// fitted whole ('contain'). Same layering as the app's ProductImage: the
// shadow is the photo's own silhouette (brightness(0) keeps its transparency,
// like the app's tintColor), blurred, in two offset layers.
export function ProductImagePreview({ src, width, height, background = '#FFFFFF', showShadow, label }: {
  src: string | undefined; width: number; height: number; background?: string; showShadow: boolean; label?: string;
}) {
  // The photo's real shape (cut-outs come in any shape), as the app reads it.
  const [aspect, setAspect] = useState(1);
  const { image, blurRadius, layers } = productShadowLayers(width, height, aspect);
  return <figure className="flex flex-col items-center gap-1">
    <div className="relative overflow-hidden rounded-xl border border-[#E5E5E6]" style={{ width, height, background }} data-testid="product-image-preview">
      {showShadow && src && <div aria-hidden className="pointer-events-none absolute inset-0" data-testid="preview-shadow">
        {layers.map(layer => <img key={layer.name} src={src} alt="" data-layer={layer.name} className="absolute"
          style={{ left: image.left, top: image.top, width: image.width, height: image.height, opacity: layer.opacity,
            // expo-image's blurRadius is about two standard deviations; CSS blur() takes one.
            filter: `brightness(0) blur(${blurRadius / 2}px)`, transform: `translate(${layer.translateX}px, ${layer.translateY}px)` }} />)}
      </div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-contain"
        onLoad={event => { const img = event.currentTarget; if (img.naturalWidth && img.naturalHeight) setAspect(img.naturalWidth / img.naturalHeight); }} />}
    </div>
    {label && <figcaption className="text-[11px] text-muted">{label}</figcaption>}
  </figure>;
}

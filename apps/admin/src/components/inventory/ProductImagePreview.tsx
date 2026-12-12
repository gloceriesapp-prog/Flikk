'use client';

import { useId, useState } from 'react';
import { productShadow, productShadowEllipse } from '@/lib/productShadow';

// A product photo exactly as the customer app draws it: a box of the app's
// size and background, the contact shadow behind (when showShadow), then the
// photo fitted whole ('contain'). Same layering as the app's ProductImage.
export function ProductImagePreview({ src, width, height, background = '#FFFFFF', showShadow, label }: {
  src: string | undefined; width: number; height: number; background?: string; showShadow: boolean; label?: string;
}) {
  const id = `shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  // The photo's real shape (cut-outs come in any shape), as the app reads it.
  const [aspect, setAspect] = useState(1);
  const { cx, cy, rx, ry } = productShadowEllipse(width, height, aspect);
  return <figure className="flex flex-col items-center gap-1">
    <div className="relative overflow-hidden rounded-xl border border-[#E5E5E6]" style={{ width, height, background }} data-testid="product-image-preview">
      {showShadow && <svg aria-hidden width={width} height={height} className="absolute inset-0" data-testid="preview-shadow">
        <defs>
          <radialGradient id={id} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#000" stopOpacity={productShadow.centerOpacity} />
            <stop offset="1" stopColor="#000" stopOpacity={productShadow.edgeOpacity} />
          </radialGradient>
        </defs>
        <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
      </svg>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt="" className="absolute inset-0 h-full w-full object-contain"
        onLoad={event => { const img = event.currentTarget; if (img.naturalWidth && img.naturalHeight) setAspect(img.naturalWidth / img.naturalHeight); }} />}
    </div>
    {label && <figcaption className="text-[11px] text-muted">{label}</figcaption>}
  </figure>;
}

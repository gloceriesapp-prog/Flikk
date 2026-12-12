'use client';

import { useEffect, useState } from 'react';
import { ProductImagePreview } from './ProductImagePreview';
import { APP_BACKGROUNDS, APP_IMAGE_SIZES, showProductShadow } from '@/lib/productShadow';
import { setProductShadow } from '@/features/product-shadow/client';

export const NO_ALPHA_NOTE = 'The shadow appears only on images with a transparent background. Use Remove background above.';
export const AFTER_CUTOUT_QUESTION = 'Background removed. Show a shadow under the product?';

// SHADOW only: whether customers see the contact shadow under this product,
// with the photo exactly as the app shows it (card and detail sizes, on white
// and on the card tile). Available only for a cut-out (transparent) photo;
// right after the background is removed it asks once whether to keep it.
// Saves at once: admin is the approver, like every other admin product edit.
export function ProductShadowPanel({ productId, imageUrl, imageHasAlpha, shadowEnabled, askAfterCutout, onShadowChange, onAnswered }: {
  productId: string; imageUrl: string | undefined; imageHasAlpha: boolean; shadowEnabled: boolean;
  /** Just switched to a cut-out (here or by the automatic worker): ask Keep / No shadow. */
  askAfterCutout: boolean;
  onShadowChange: (enabled: boolean) => void;
  onAnswered: () => void;
}) {
  const [globalOn, setGlobalOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/product-shadows', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
      .then(data => setGlobalOn(data ? data.enabled !== false : null)).catch(() => setGlobalOn(null));
  }, []);

  if (!imageUrl) return null;
  const choose = async (enabled: boolean) => {
    setBusy(true); setError(null);
    try {
      if (enabled !== shadowEnabled) { await setProductShadow([productId], enabled); onShadowChange(enabled); }
      onAnswered();
    } catch (e) { setError(e instanceof Error ? e.message : 'Failed.'); } finally { setBusy(false); }
  };
  const shown = showProductShadow(globalOn ?? true, { imageHasAlpha, shadowEnabled });

  return <section className="flex flex-col gap-3 rounded-2xl border border-border p-4" aria-label="Shadow">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h4 className="text-sm font-semibold text-ink">Shadow</h4>
        <p className="text-xs text-muted" data-testid="shadow-status">
          {!shadowEnabled ? 'Off: no shadow for this product.'
            : !imageHasAlpha ? 'On: it will show once this photo has a transparent background.'
              : shown ? 'On: customers see a soft shadow under the product.' : 'On for this product, but off for all products (App settings).'}
        </p>
      </div>
      <div className="flex rounded-full border border-gray-200 p-0.5" role="group" aria-label="Shadow for this product">
        {/* Always works: it saves this product's choice. The shadow itself
            only draws on a transparent (cut-out) photo. */}
        {[true, false].map(value => <button key={String(value)} type="button" aria-pressed={shadowEnabled === value}
          disabled={busy || (shadowEnabled === value && !askAfterCutout)} onClick={() => void choose(value)}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold disabled:cursor-default ${shadowEnabled === value ? 'bg-ink text-white' : 'text-ink'}`}>
          {value ? 'On' : 'Off'}
        </button>)}
      </div>
    </div>
    {imageHasAlpha && askAfterCutout && <div className="flex flex-wrap items-center gap-2 rounded-xl bg-accent p-3" role="status">
      <p className="text-xs font-semibold text-ink">{AFTER_CUTOUT_QUESTION}</p>
      <button type="button" disabled={busy} onClick={() => void choose(true)} className="rounded-[10px] bg-brand px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40">Keep shadow</button>
      <button type="button" disabled={busy} onClick={() => void choose(false)} className="rounded-[10px] border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">No shadow</button>
    </div>}
    {!imageHasAlpha && <p className="text-xs text-muted">{NO_ALPHA_NOTE}</p>}
    {imageHasAlpha && globalOn === false && <p className="text-xs text-amber-700">Product shadows are off for all products (App settings), so customers see none right now.</p>}
    {imageHasAlpha && <div className="flex flex-wrap items-end gap-4">
      {APP_BACKGROUNDS.map(bg => <div key={bg.label} className="flex items-end gap-3">
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.card} background={bg.color} showShadow={shown} label={`Card · ${bg.label}`} />
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.detail} background={bg.color} showShadow={shown} label={`Detail · ${bg.label}`} />
      </div>)}
    </div>}
    {error && <p className="text-xs font-medium text-danger">{error}</p>}
  </section>;
}

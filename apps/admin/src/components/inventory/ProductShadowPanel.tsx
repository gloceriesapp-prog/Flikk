'use client';

import { useEffect, useState } from 'react';
import { ProductImagePreview } from './ProductImagePreview';
import { APP_BACKGROUNDS, APP_IMAGE_SIZES, showProductShadow } from '@/lib/productShadow';
import { makeCutout, setProductImage, setProductShadow } from '@/features/product-shadow/client';

export const NO_ALPHA_NOTE = 'Shadow appears only on images with a transparent background. Use Remove background first.';

// The product photo as customers see it (card and detail sizes, on white and
// on the card tile), the per-product shadow toggle, and background removal
// with an Original | Cutout choice. Shadow and photo changes save at once:
// admin is the approver, like every other admin product edit.
export function ProductShadowPanel({ productId, imageUrl, imageHasAlpha, shadowEnabled, originalImageUrl, onImageChange, onShadowChange }: {
  productId: string; imageUrl: string | undefined; imageHasAlpha: boolean; shadowEnabled: boolean; originalImageUrl?: string;
  onImageChange: (next: { imageUrl: string; imageHasAlpha: boolean; originalImageUrl?: string }) => void;
  onShadowChange: (enabled: boolean) => void;
}) {
  const [globalOn, setGlobalOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<'shadow' | 'cutout' | 'swap' | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/product-shadows', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
      .then(data => setGlobalOn(data ? data.enabled !== false : null)).catch(() => setGlobalOn(null));
  }, []);

  const shown = showProductShadow(globalOn ?? true, { imageHasAlpha, shadowEnabled });
  const run = async (kind: 'shadow' | 'cutout' | 'swap', task: () => Promise<void>) => {
    setBusy(kind); setError(null);
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Failed.'); } finally { setBusy(null); }
  };
  const toggleShadow = () => run('shadow', async () => {
    await setProductShadow([productId], !shadowEnabled);
    onShadowChange(!shadowEnabled);
  });
  const removeBackground = () => run('cutout', async () => {
    if (!imageUrl) return;
    setCutoutUrl((await makeCutout(originalImageUrl ?? imageUrl)).url);
  });
  const useCutout = () => run('swap', async () => {
    if (!cutoutUrl || !imageUrl) return;
    const next = await setProductImage(productId, cutoutUrl, originalImageUrl ?? imageUrl);
    onImageChange({ imageUrl: next.imageUrl, imageHasAlpha: next.imageHasAlpha, originalImageUrl: next.originalImageUrl ?? undefined });
    setCutoutUrl(null);
  });
  const useOriginal = () => run('swap', async () => {
    if (!originalImageUrl) return;
    const next = await setProductImage(productId, originalImageUrl, null);
    onImageChange({ imageUrl: next.imageUrl, imageHasAlpha: next.imageHasAlpha, originalImageUrl: undefined });
  });

  if (!imageUrl) return null;
  return <section className="flex flex-col gap-3 rounded-2xl border border-border p-4" aria-label="Customer app preview">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h4 className="text-sm font-semibold text-ink">In the customer app</h4>
      <div className="flex items-center gap-2">
        <button type="button" onClick={toggleShadow} disabled={busy !== null} aria-pressed={shadowEnabled}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">
          Shadow: {shadowEnabled ? 'On' : 'Off'}
        </button>
        <button type="button" onClick={removeBackground} disabled={busy !== null}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">
          {busy === 'cutout' ? 'Removing background…' : 'Remove background'}
        </button>
        {originalImageUrl && <button type="button" onClick={useOriginal} disabled={busy !== null}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">Use original photo</button>}
      </div>
    </div>
    {globalOn === false && <p className="text-xs text-amber-700">Product shadows are off for all products (App settings).</p>}
    {!imageHasAlpha && <p className="text-xs text-muted">{NO_ALPHA_NOTE}</p>}
    <div className="flex flex-wrap items-end gap-4">
      {APP_BACKGROUNDS.map(bg => <div key={bg.label} className="flex items-end gap-3">
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.card} background={bg.color} showShadow={shown} label={`Card · ${bg.label}`} />
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.detail} background={bg.color} showShadow={shown} label={`Detail · ${bg.label}`} />
      </div>)}
    </div>
    {cutoutUrl && <div className="flex flex-col gap-2 rounded-xl bg-accent p-3">
      <div className="flex flex-wrap gap-4">
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.card} background="#FAFAFA" showShadow={shown} label="Original" />
        <ProductImagePreview src={cutoutUrl} {...APP_IMAGE_SIZES.card} background="#FAFAFA" showShadow={showProductShadow(globalOn ?? true, { imageHasAlpha: true, shadowEnabled })} label="Cutout" />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={useCutout} disabled={busy !== null} className="rounded-[10px] bg-brand px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">Use cutout</button>
        <button type="button" onClick={() => setCutoutUrl(null)} disabled={busy !== null} className="rounded-[10px] border border-gray-200 px-3 py-2 text-xs font-semibold text-ink">Keep original</button>
      </div>
    </div>}
    {error && <p className="text-xs font-medium text-danger">{error}</p>}
  </section>;
}

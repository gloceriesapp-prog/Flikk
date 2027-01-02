'use client';

import { useState } from 'react';
import { ProductImagePreview } from './ProductImagePreview';
import { APP_IMAGE_SIZES } from '@/lib/productShadow';
import { makeCleanEdges, makeCutout, setProductImage } from '@/features/product-shadow/client';

// BACKGROUND only: is the cover photo the original or a cut-out, remove the
// background (rembg) and compare, or go back to the original. The shadow is a
// separate choice (ProductShadowPanel); nothing here turns it on or off, and
// the comparison is drawn without a shadow so only the background differs.
// A cut-out with a rim of its old background can be cleaned the same way.
export function BackgroundRemovalPanel({ productId, imageUrl, imageHasAlpha, originalImageUrl, onImageChange }: {
  productId: string; imageUrl: string | undefined; imageHasAlpha: boolean; originalImageUrl?: string;
  onImageChange: (next: { imageUrl: string; imageHasAlpha: boolean; originalImageUrl?: string; becameCutout: boolean }) => void;
}) {
  const [busy, setBusy] = useState<'cutout' | 'swap' | null>(null);
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!imageUrl) return null;

  const run = async (kind: 'cutout' | 'swap', task: () => Promise<void>) => {
    setBusy(kind); setError(null);
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : 'Failed.'); } finally { setBusy(null); }
  };
  const removeBackground = () => run('cutout', async () => {
    setCutoutUrl((await makeCutout(originalImageUrl ?? imageUrl)).url);
  });
  const cleanEdges = () => run('cutout', async () => {
    setCutoutUrl((await makeCleanEdges(imageUrl)).url);
  });
  const useCutout = () => run('swap', async () => {
    if (!cutoutUrl) return;
    const next = await setProductImage(productId, cutoutUrl, originalImageUrl ?? imageUrl);
    onImageChange({ imageUrl: next.imageUrl, imageHasAlpha: next.imageHasAlpha, originalImageUrl: next.originalImageUrl ?? undefined, becameCutout: true });
    setCutoutUrl(null);
  });
  const restoreOriginal = () => run('swap', async () => {
    if (!originalImageUrl) return;
    const next = await setProductImage(productId, originalImageUrl, null);
    onImageChange({ imageUrl: next.imageUrl, imageHasAlpha: next.imageHasAlpha, originalImageUrl: undefined, becameCutout: false });
  });

  const status = imageHasAlpha
    ? originalImageUrl ? 'Background removed (you can restore the original).' : 'Background removed (transparent photo).'
    : 'Original photo, background kept.';
  return <section className="flex flex-col gap-3 rounded-2xl border border-border p-4" aria-label="Background">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div>
        <h4 className="text-sm font-semibold text-ink">Background</h4>
        <p className="text-xs text-muted" data-testid="background-status">{status}</p>
      </div>
      <div className="flex gap-2">
        {!imageHasAlpha && <button type="button" onClick={removeBackground} disabled={busy !== null}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">
          {busy === 'cutout' ? 'Removing background…' : 'Remove background'}
        </button>}
        {imageHasAlpha && <button type="button" onClick={cleanEdges} disabled={busy !== null}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">
          {busy === 'cutout' ? 'Cleaning edges…' : 'Clean edges'}
        </button>}
        {originalImageUrl && <button type="button" onClick={restoreOriginal} disabled={busy !== null}
          className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">Restore original photo</button>}
      </div>
    </div>
    {cutoutUrl && <div className="flex flex-col gap-2 rounded-xl bg-accent p-3">
      <div className="flex flex-wrap gap-4">
        <ProductImagePreview src={imageUrl} {...APP_IMAGE_SIZES.card} background="#FAFAFA" showShadow={false} label={imageHasAlpha ? 'Now' : 'Original'} />
        <ProductImagePreview src={cutoutUrl} {...APP_IMAGE_SIZES.card} background="#FAFAFA" showShadow={false} label={imageHasAlpha ? 'Clean edges' : 'Background removed'} />
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={useCutout} disabled={busy !== null} className="rounded-[10px] bg-brand px-3 py-2 text-xs font-semibold text-white disabled:opacity-40">{imageHasAlpha ? 'Use' : 'Use cutout'}</button>
        <button type="button" onClick={() => setCutoutUrl(null)} disabled={busy !== null} className="rounded-[10px] border border-gray-200 px-3 py-2 text-xs font-semibold text-ink">{imageHasAlpha ? 'Keep as it is' : 'Keep original'}</button>
      </div>
    </div>}
    {error && <p className="text-xs font-medium text-danger">{error}</p>}
  </section>;
}

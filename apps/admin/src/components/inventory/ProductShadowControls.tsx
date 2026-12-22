'use client';

import { useState } from 'react';
import type { Product } from '@/lib/types';
import { bulkRemoveBackground, runQueue, setProductShadow, type QueueResult } from '@/features/product-shadow/client';

// Small oval mark: filled = this product's shadow is on.
export function ShadowIcon({ on }: { on: boolean }) {
  return <svg aria-hidden width="18" height="12" viewBox="0 0 18 12">
    <ellipse cx="9" cy="8" rx="7.5" ry="3" fill={on ? '#292B2B' : 'none'} stroke="#292B2B" strokeWidth="1.2" opacity={on ? 0.75 : 0.45} />
  </svg>;
}

// Background state of the cover photo: shown apart from the shadow toggle.
export function CutoutBadge({ product }: { product: Product }) {
  return product.imageHasAlpha
    ? <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8]" title="Background removed (transparent photo)">Cut-out</span>
    : null;
}

// Shadow on/off for one product: always saves the choice; the shadow itself
// draws only on a cut-out (transparent) photo, so it's dimmed on others.
export function ShadowToggleButton({ product, onChange }: { product: Product; onChange: (enabled: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const on = product.shadowEnabled !== false;
  const cutout = product.imageHasAlpha === true;
  return <button type="button" disabled={busy} aria-pressed={on}
    title={`Shadow ${on ? 'on' : 'off'}${cutout ? '' : ' (shows once the background is removed)'} — click to turn ${on ? 'off' : 'on'}`}
    onClick={async () => { setBusy(true); try { await setProductShadow([product.id], !on); onChange(!on); } finally { setBusy(false); } }}
    className={`rounded-full border border-gray-200 p-1.5 disabled:opacity-40 ${cutout ? '' : 'opacity-60'}`}>
    <ShadowIcon on={on} />
  </button>;
}

// Bulk actions for the selected products. Background removal runs one product
// at a time with progress; a product changes only when its cut-out succeeded,
// and every failure is listed.
export function ShadowBulkBar({ selected, onUpdated, onClear }: {
  selected: Product[];
  onUpdated: (changes: { id: string; patch: Partial<Product> }[]) => void;
  onClear: () => void;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failures, setFailures] = useState<QueueResult<unknown>[]>([]);
  if (!selected.length) return null;
  const busy = progress !== null;

  const setShadow = async (enabled: boolean) => {
    setFailures([]);
    const result = await runQueue([{ id: 'all' }], () => setProductShadow(selected.map(p => p.id), enabled));
    if (result[0]?.ok) onUpdated(selected.map(p => ({ id: p.id, patch: { shadowEnabled: enabled } })));
    else setFailures(result);
  };
  const removeBackgrounds = async () => {
    setFailures([]); setProgress({ done: 0, total: selected.length });
    const results = await bulkRemoveBackground(selected, (done, total) => setProgress({ done, total }));
    onUpdated(results.filter(r => r.ok && r.value).map(r => ({ id: r.id,
      patch: { imageUrl: r.value!.imageUrl, imageHasAlpha: r.value!.imageHasAlpha, originalImageUrl: r.value!.originalImageUrl ?? undefined } })));
    setFailures(results.filter(r => !r.ok));
    setProgress(null);
  };

  const names = new Map(selected.map(p => [p.id, p.name]));
  const cutouts = selected.filter(p => p.imageHasAlpha).length;
  return <div className="sticky top-2 z-20 flex flex-col gap-2 rounded-2xl border border-border bg-card p-3 shadow-sm">
    <div className="flex flex-wrap items-center gap-4">
      <span className="text-sm font-semibold text-ink">{selected.length} selected</span>
      {/* Background and shadow are separate choices: two groups. */}
      <div className="flex items-center gap-2" role="group" aria-label="Background">
        <span className="text-xs font-semibold text-muted">Background</span>
        <button type="button" disabled={busy} onClick={() => void removeBackgrounds()} className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">
          {progress ? `Removing backgrounds… ${progress.done}/${progress.total}` : 'Remove background'}
        </button>
      </div>
      <div className="flex items-center gap-2" role="group" aria-label="Shadow">
        <span className="text-xs font-semibold text-muted" title="Shows only on cut-out photos">Shadow ({cutouts} cut-out{cutouts === 1 ? '' : 's'})</span>
        <button type="button" disabled={busy} onClick={() => void setShadow(true)} className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">On</button>
        <button type="button" disabled={busy} onClick={() => void setShadow(false)} className="rounded-full border border-gray-200 px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-40">Off</button>
      </div>
      <button type="button" disabled={busy} onClick={onClear} className="ml-auto text-xs font-semibold text-muted underline">Clear</button>
    </div>
    {failures.length > 0 && <ul className="text-xs text-danger" aria-label="Failed">
      {failures.map(f => <li key={f.id}>{names.get(f.id) ?? 'Selected products'}: {f.error}</li>)}
    </ul>}
  </div>;
}

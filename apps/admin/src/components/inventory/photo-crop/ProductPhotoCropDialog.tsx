'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from '@/components/icons';
import type { PhotoCropOptions } from './useProductPhotoCrop';
import { cropProductPhoto, DEFAULT_PHOTO_CROP, productPhotoDrawPlan, readProductPhotoBounds, PRODUCT_PHOTO_WIDTH, PRODUCT_PHOTO_HEIGHT, type PhotoCrop, type PhotoRect } from '@/lib/productPhotoCrop';

function CropPreview({ file, crop, onChange, onReady }: {
  file: File; crop: PhotoCrop; onChange: (crop: PhotoCrop) => void; onReady: (ready: boolean) => void;
}) {
  const [photo, setPhoto] = useState<{ url: string; width: number; height: number; bounds: PhotoRect } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    let active = true;
    image.onload = () => {
      if (!active) return;
      try {
        const bounds = readProductPhotoBounds(image);
        setPhoto({ url, width: image.naturalWidth, height: image.naturalHeight, bounds });
        onReady(true);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : 'Could not read this photo.'); onReady(false);
      }
    };
    image.onerror = () => { if (active) { setError('Could not open this photo. Choose a JPG, PNG or WebP image.'); onReady(false); } };
    image.src = url;
    return () => { active = false; URL.revokeObjectURL(url); };
  }, [file, onReady]);
  const plan = photo && productPhotoDrawPlan(photo.width, photo.height, crop, photo.bounds);
  const scale = plan ? plan.destination.width / plan.source.width : 1;
  const positioned = photo && plan && crop.mode !== 'original' ? {
    width: `${photo.width * scale / PRODUCT_PHOTO_WIDTH * 100}%`,
    height: `${photo.height * scale / PRODUCT_PHOTO_HEIGHT * 100}%`,
    left: `${(plan.destination.x - plan.source.x * scale) / PRODUCT_PHOTO_WIDTH * 100}%`,
    top: `${(plan.destination.y - plan.source.y * scale) / PRODUCT_PHOTO_HEIGHT * 100}%`,
  } : undefined;
  const fill = crop.mode === 'fill';
  return <div className="grid gap-5 sm:grid-cols-[240px_1fr]">
    <div>
      <div className="relative mx-auto aspect-[4/5] w-full max-w-60" aria-label="Product card crop preview">
        <div className="absolute inset-0 overflow-hidden rounded-2xl border border-border bg-[#F9FAFB]">
        {photo && <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt="Selected product photo" draggable={false}
            className={positioned ? 'absolute max-w-none' : 'h-full w-full object-contain'}
            style={positioned} />
        </>}
        {!photo && <span role="status" className="flex h-full items-center justify-center p-4 text-center text-xs text-muted">{error ?? 'Opening photo…'}</span>}
        </div>
        {photo && crop.mode === 'fit' && <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-brand/20" />
          <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-brand/20" />
        </div>}
      </div>
      <p className="mt-2 text-center text-[11px] text-muted">4:5 product card · 1000 × 1250 px</p>
    </div>
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-2 font-semibold">Photo fit</legend>
        <label className="flex items-center gap-2"><input type="radio" name="photo-fit" checked={crop.mode === 'fit'} onChange={() => onChange({ ...DEFAULT_PHOTO_CROP })} />Centre product · 4:5 (recommended)</label>
        <label className="flex items-center gap-2"><input type="radio" name="photo-fit" checked={fill} onChange={() => onChange({ ...DEFAULT_PHOTO_CROP, mode: 'fill' })} />Fill frame · 4:5</label>
        <label className="flex items-center gap-2"><input type="radio" name="photo-fit" checked={crop.mode === 'original'} onChange={() => onChange({ ...crop, mode: 'original' })} />Keep full original</label>
      </fieldset>
      {fill ? <>
        <p className="text-xs text-muted">Adjust the crop to choose which part of the image fills the card. This option may crop the product.</p>
        {([['x', 'Horizontal position', 0, 100, 1], ['y', 'Vertical position', 0, 100, 1], ['zoom', 'Zoom', 1, 3, 0.01]] as const).map(([key, label, min, max, step]) => <label key={key} className="flex flex-col gap-2 text-xs font-medium">
          {label}
          <input type="range" aria-label={label} min={min} max={max} step={step} value={crop[key]} disabled={!photo} onChange={event => onChange({ ...crop, [key]: Number(event.target.value) })} className="w-full accent-[#155DFC]" />
        </label>)}
        <button type="button" className="self-start text-xs font-medium text-brand" onClick={() => onChange({ ...DEFAULT_PHOTO_CROP, mode: 'fill' })}>Reset crop</button>
        <p className="text-[11px] text-muted">Output: 1000 × 1250 px. Small photos may look softer when enlarged.</p>
      </> : crop.mode === 'fit' ? <>
        <p className="text-xs text-muted">Keeps the whole product and centres it horizontally and vertically. Transparent empty edges are ignored. Background removal remains a separate action.</p>
        <label className="flex flex-col gap-2 text-xs font-medium">Product size
          <input type="range" aria-label="Product size" min={0.5} max={1.1} step={0.01} value={crop.zoom} disabled={!photo} onChange={event => onChange({ ...crop, zoom: Number(event.target.value) })} className="w-full accent-[#155DFC]" />
        </label>
        <button type="button" className="self-start text-xs font-medium text-brand" onClick={() => onChange({ ...DEFAULT_PHOTO_CROP })}>Reset to centre</button>
        <p className="text-[11px] text-muted">Exports a transparent 1000 × 1250 px canvas. The product fills up to 88% of the frame by default, with no stretching.</p>
      </> : <p className="text-xs text-muted">Keeps the whole image. Photos with a different ratio may show space around them in the card.</p>}
    </div>
  </div>;
}

export function ProductPhotoCropDialog({ files, notice, confirmLabel, keep, onComplete }: PhotoCropOptions & { files: File[]; notice?: string | null; onComplete: (files: File[] | null) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const controller = useRef<AbortController | null>(null);
  const [index, setIndex] = useState(0);
  const [crops, setCrops] = useState(() => files.map((_, i): PhotoCrop => ({ ...DEFAULT_PHOTO_CROP, ...(keep?.[i] ? { mode: 'original' } : {}) })));
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    dialog.current?.showModal();
    return () => { controller.current?.abort(); };
  }, []);

  function navigate(next: number) { setReady(false); setIndex(next); setError(null); }
  async function confirm() {
    setBusy(true); setError(null);
    const abort = new AbortController(); controller.current = abort;
    try {
      const prepared: File[] = [];
      // Decode/export sequentially to bound memory and preserve selection order.
      for (let i = 0; i < files.length; i++) {
        setProgress(i + 1);
        prepared.push(await cropProductPhoto(files[i]!, crops[i]!, abort.signal));
      }
      onComplete(prepared);
    } catch (failure) {
      if (!abort.signal.aborted) { setError(failure instanceof Error ? failure.message : 'Could not prepare photos.'); setBusy(false); }
    }
  }
  return createPortal(<dialog ref={dialog} aria-labelledby="product-photo-crop-title"
    className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%_-_2rem)] max-w-2xl overflow-hidden rounded-3xl bg-white p-0 text-ink shadow-xl backdrop:bg-black/50"
    onClick={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onComplete(null); }}>
    <div className="flex max-h-[92dvh] flex-col">
    <div className="flex shrink-0 items-start justify-between gap-3 px-5 pb-4 pt-5">
      <div><h3 id="product-photo-crop-title" className="text-lg font-semibold">Fit product photos</h3><p className="mt-1 text-xs text-muted">Photo {index + 1} of {files.length} · {files[index]!.name}</p></div>
      <button type="button" aria-label="Cancel photo crop" onClick={() => onComplete(null)} className="p-2 text-muted"><X size={18} /></button>
    </div>
    <div className="min-h-0 overflow-y-auto px-5">
    {notice && <p role="status" className="mb-4 rounded-xl bg-brand/5 px-3 py-2 text-xs leading-5 text-ink">{notice}</p>}
    <fieldset disabled={busy}>
      <CropPreview key={index} file={files[index]!} crop={crops[index]!} onReady={setReady}
        onChange={crop => setCrops(previous => previous.map((value, i) => i === index ? crop : value))} />
    </fieldset>
    {error && <p role="alert" className="mt-3 text-xs text-danger">{error}</p>}
    <p className="mt-4 text-xs text-muted">{keep ? 'Photos already 4:5 start on Keep full original, so they stay as they are.' : <>Review each photo before uploading. The centred 4:5 option preserves transparency; your selected image style is applied after upload. To keep a scene or background, choose None.</>}</p>
    </div>
    <div className="mt-4 flex shrink-0 items-center justify-between gap-2 border-t border-border p-5">
      <button type="button" onClick={() => onComplete(null)} className="rounded-xl border border-border px-4 py-2 text-sm">Cancel</button>
      <div className="flex gap-2">
        {index > 0 && <button type="button" disabled={busy} onClick={() => navigate(index - 1)} className="rounded-xl border border-border px-4 py-2 text-sm disabled:opacity-50">Previous</button>}
        {index < files.length - 1 ? <button type="button" disabled={busy || !ready} onClick={() => navigate(index + 1)} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Next photo</button>
          : <button type="button" disabled={busy || !ready} onClick={() => void confirm()} className="rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? `Preparing ${progress}/${files.length}…` : confirmLabel ?? `Use ${files.length === 1 ? 'photo' : `${files.length} photos`}`}</button>}
      </div>
    </div>
    </div>
  </dialog>, document.body);
}

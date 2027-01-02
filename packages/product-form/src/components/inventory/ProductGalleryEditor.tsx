'use client';

import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ImagePlus, X } from '../icons';
import { useProductPhotoCrop } from './photo-crop/useProductPhotoCrop';
import { MAX_PHOTOS } from '../../lib/productValidation';
import { orderByName } from '../../lib/photoOrder';
import { fitSavedPhotos, loadPhotoFile } from '../../lib/fitReviewPhotos';
import { isFittedPhoto } from '../../lib/productPhotoCrop';
import { useImproveQuality } from './ImproveQualityToggle';
import { uploadPhoto, originalProductPhoto, type UploadedPhoto } from '../../lib/productPhotoUpload';

export function ProductGalleryEditor({
  urls,
  hasCover,
  coverUrl,
  coverFields,
  onChange,
  onSwapCover,
  onUpload,
  onUploadingChange,
  statusBadge,
  preserveOriginal = false,
  removeGeminiWatermark = false,
  onPhotoUploaded,
  existingProductId,
  onFitted,
  max = MAX_PHOTOS,
  fileOrder,
}: {
  max?: number; // cover included
  // Selected files with these names go first, in this order.
  fileOrder?: string[];
  // Swaps refitted photos in place (old url to new photo). Shows the Fit button.
  onFitted?: (swaps: Map<string, UploadedPhoto>) => void;
  existingProductId?: string;
  preserveOriginal?: boolean;
  removeGeminiWatermark?: boolean;
  onPhotoUploaded?: (photo: UploadedPhoto) => void;
  urls: string[];
  hasCover: boolean;
  coverUrl?: string;
  coverFields?: ReactNode;
  statusBadge?: (url: string) => ReactNode;
  onChange: (urls: string[]) => void;
  onSwapCover: () => void;
  onUpload: (photos: UploadedPhoto[], replaceCover: boolean) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const { preparePhotos, cropDialog, processingNotice } = useProductPhotoCrop(removeGeminiWatermark);
  const [preparing, setPreparing] = useState(false);
  const { improve, toggle } = useImproveQuality(!removeGeminiWatermark);
  const input = useRef<HTMLInputElement>(null);
  const replaceCoverOnPick = useRef(false);
  const inFlight = useRef(false);
  const sourceRequest = useRef<AbortController | null>(null);
  useEffect(() => () => sourceRequest.current?.abort(), []);
  const [remaining, setRemaining] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const count = urls.length + Number(hasCover);
  const available = Math.max(0, max - count);

  function choosePhotos(replaceCover: boolean) {
    replaceCoverOnPick.current = replaceCover;
    input.current?.click();
  }

  async function uploadBatch(event: ChangeEvent<HTMLInputElement>) {
    const files = orderByName(Array.from(event.target.files ?? []), fileOrder);
    event.target.value = '';
    // Too many photos: let uploadFiles say so before any time is spent on them.
    const fits = files.length <= available + Number(replaceCoverOnPick.current && hasCover);
    if (inFlight.current) return;
    setPreparing(true);
    onUploadingChange(true);
    try {
      await uploadFiles(fits ? await improve(files) : files, replaceCoverOnPick.current);
    } finally {
      if (!inFlight.current) { setPreparing(false); onUploadingChange(false); }
    }
  }

  async function cleanCurrentPhoto() {
    if (inFlight.current || !existingProductId) return;
    // Disable the form during the read-only download as well as cleanup.
    inFlight.current = true; setPreparing(true); setLoadingSaved(true); onUploadingChange(true); setErrors([]);
    const operation = new AbortController();
    sourceRequest.current = operation;
    let file: File;
    try {
      const response = await fetch(`/api/product-images/source?productId=${encodeURIComponent(existingProductId)}`, { cache: 'no-store', signal: operation.signal });
      if (!response.ok) throw new Error((await response.json()).error ?? 'Could not load the photo.');
      const blob = await response.blob();
      operation.signal.throwIfAborted();
      file = new File([blob], 'saved-product-photo.webp', { type: blob.type });
    } catch (error) {
      if (!operation.signal.aborted) setErrors([error instanceof Error ? error.message : 'Could not load the photo.']);
      return;
    } finally {
      inFlight.current = false; setPreparing(false); setLoadingSaved(false); onUploadingChange(false);
      if (sourceRequest.current === operation) sourceRequest.current = null;
    }
    await uploadFiles([file], true, true);
  }

  async function upload(file: File) {
    const photo = await uploadPhoto(file, 'product-images');
    onPhotoUploaded?.(photo);
    return preserveOriginal ? originalProductPhoto(photo) : photo;
  }

  const saved = [coverUrl, ...urls].filter((url): url is string => !!url);
  async function fitCurrentPhotos() {
    if (inFlight.current) return;
    inFlight.current = true; setPreparing(true); onUploadingChange(true); setErrors([]);
    try {
      const photos = await fitSavedPhotos(saved.length, {
        load: (index) => loadPhotoFile(`/api/product-images/source?url=${encodeURIComponent(saved[index]!)}`, `photo-${index + 1}.webp`),
        isFitted: isFittedPhoto,
        prepare: (files, keep) => preparePhotos(files, false, { keep }),
        upload,
      });
      const swaps = new Map(photos?.flatMap((photo, i) => photo ? [[saved[i]!, photo] as const] : []));
      if (swaps.size) onFitted?.(swaps);
    } catch (failure) {
      setErrors([failure instanceof Error ? failure.message : 'Could not fit the photos.']);
    } finally {
      inFlight.current = false; setPreparing(false); onUploadingChange(false);
    }
  }

  async function uploadFiles(selected: File[], replaceCover: boolean, requireCleanup = false) {
    let files = selected;
    if (inFlight.current || !files.length) return;
    const capacity = available + Number(replaceCover && hasCover);
    if (files.length > capacity) {
      setErrors([capacity ? `Choose up to ${capacity} photo${capacity === 1 ? '' : 's'}, or remove existing gallery photos to make room.`
        : `A product can have at most ${max} photos. Remove one to add another.`]);
      return;
    }

    inFlight.current = true;
    setErrors([]);
    setPreparing(true);
    onUploadingChange(true);
    const photos: UploadedPhoto[] = [];
    const failures: string[] = [];
    try {
      const adjusted = await preparePhotos(files, requireCleanup);
      if (!adjusted) return;
      files = adjusted;
      setPreparing(false);
      setRemaining(files.length);
      const hasDesignatedCover = replaceCover || !hasCover;
      if (hasDesignatedCover) {
        const cover = files[0]!;
        try {
          photos.push(await upload(cover));
        } catch (error) {
          setErrors([`Main photo (${cover.name}) could not be uploaded. ${error instanceof Error ? error.message : 'Please try again.'}`]);
          return;
        }
        setRemaining(files.length - 1);
      }
      // The upload route processes at most two images at once. allSettled
      // returns results in file order even when the second one finishes first.
      for (let offset = Number(hasDesignatedCover); offset < files.length; offset += 2) {
        const group = files.slice(offset, offset + 2);
        const results = await Promise.allSettled(group.map((file) => upload(file)));
        results.forEach((result, index) => {
          if (result.status === 'fulfilled') photos.push(result.value);
          else {
            const error = result.reason;
            failures.push(`${group[index]!.name} · ${error instanceof Error ? error.message : 'Upload failed. Try again.'}`);
          }
        });
        setRemaining(files.length - offset - group.length);
      }
      if (photos.length) onUpload(photos, replaceCover);
      setErrors(failures);
    } catch (failure) {
      setErrors([failure instanceof Error ? failure.message : 'Image preparation failed. No image was uploaded.']);
    } finally {
      inFlight.current = false;
      setPreparing(false);
      setRemaining(0);
      onUploadingChange(false);
    }
  }

  // Ticking the box cleans the saved main photo straight away.
  const wasOn = useRef(removeGeminiWatermark);
  useEffect(() => {
    const turnedOn = removeGeminiWatermark && !wasOn.current;
    wasOn.current = removeGeminiWatermark;
    if (turnedOn && existingProductId && hasCover) void cleanCurrentPhoto();
  });

  function move(from: number, to: number) {
    const next = [...urls];
    const [url] = next.splice(from, 1);
    next.splice(to, 0, url!);
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-2">
      {cropDialog}
      {loadingSaved && <p role="status" className="text-xs text-muted">Loading the saved photo…</p>}
      {processingNotice && <p role="status" className="text-xs text-muted">{processingNotice}</p>}
      {removeGeminiWatermark && errors.length > 0 && <p role="alert" className="text-xs text-danger">{errors[0]}</p>}
      {existingProductId && hasCover && removeGeminiWatermark && <button type="button" onClick={cleanCurrentPhoto}
        disabled={preparing || remaining > 0} className="self-start rounded-xl border border-brand px-3 py-2 text-xs font-semibold text-brand disabled:opacity-50">
        Clean current photo
      </button>}
      {coverFields && (
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => choosePhotos(true)} disabled={preparing || remaining > 0}
            aria-label="Select main product image and gallery photos"
            className="relative flex h-28 w-28 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border border-border bg-accent text-muted disabled:opacity-60">
            {coverUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={coverUrl} alt="" className="h-full w-full bg-[#F9FAFB] object-contain" />
                {statusBadge?.(coverUrl)}
                <span className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[10px] text-white">1</span>
              </>
            ) : (
              <>
                <ImagePlus size={20} />
                <span className="text-[10px] font-medium">Product images</span>
              </>
            )}
          </button>
          {coverFields}
        </div>
      )}
      <p className="text-xs font-medium text-muted">
        Photos ({count}/{max})
      </p>
      <p className="text-xs text-muted">
        {coverFields ? 'Select multiple files from the Product images tile. The first becomes the main image.' : hasCover ? 'Use the arrows to change the photo order.' : 'The first uploaded photo becomes the main image.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {urls.map((url, index) => (
          <div key={url} className="relative h-20 w-20 overflow-hidden rounded-2xl border border-border bg-accent">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`Photo ${index + 2}`} className="h-full w-full bg-[#F9FAFB] object-contain" />
            {statusBadge?.(url)}
            <span aria-hidden="true" className="absolute left-1 top-1 rounded bg-black/60 px-1 text-[10px] text-white">{index + 2}</span>
            <button
              type="button"
              onClick={() => onChange(urls.filter((_, i) => i !== index))}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
              aria-label={`Remove photo ${index + 2}`}
            >
              <X size={12} />
            </button>
            <div className="absolute inset-x-1 bottom-1 flex justify-between">
              <button
                type="button"
                onClick={() => index === 0 ? onSwapCover() : move(index, index - 1)}
                disabled={index === 0 && !hasCover}
                className="rounded-full bg-black/60 p-0.5 text-white disabled:invisible"
                aria-label={index === 0 ? 'Make photo 2 the main photo' : `Move photo ${index + 2} earlier`}
                title={index === 0 ? 'Make main photo' : 'Move earlier'}
              >
                <ChevronLeft size={12} />
              </button>
              <button
                type="button"
                onClick={() => move(index, index + 1)}
                disabled={index === urls.length - 1}
                className="rounded-full bg-black/60 p-0.5 text-white disabled:invisible"
                aria-label={`Move photo ${index + 2} later`}
              >
                <ChevronRight size={12} />
              </button>
            </div>
          </div>
        ))}
        {available > 0 && (
          <button type="button" onClick={() => choosePhotos(false)} disabled={preparing || remaining > 0}
            className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border border-border bg-accent text-muted disabled:opacity-60">
            <ImagePlus size={20} />
            <span className="text-[10px] font-medium">Add photos</span>
          </button>
        )}
      </div>
      {toggle}
      {onFitted && saved.length > 0 && (
        <button type="button" onClick={() => void fitCurrentPhotos()} disabled={preparing || remaining > 0}
          className="flex h-9 items-center gap-1.5 self-start rounded-full border border-border bg-card px-3 text-sm font-medium text-ink hover:bg-accent disabled:opacity-50">
          <ImagePlus size={14} />
          {saved.length === 1 ? 'Fit photo · 4:5' : `Fit ${saved.length} photos · 4:5`}
        </button>
      )}
      <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp"
        aria-label="Choose product photos" onChange={uploadBatch} className="hidden" />
      {remaining > 0 && <p role="status" className="text-xs text-muted">Uploading photos · {remaining} remaining</p>}
      {!removeGeminiWatermark && errors.length > 0 && (
        <ul role="alert" className="space-y-1 text-xs text-danger">
          {errors.map((error, index) => <li key={index}>{error}</li>)}
        </ul>
      )}
    </div>
  );
}

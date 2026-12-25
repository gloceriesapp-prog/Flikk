'use client';

// The same photo fit step as Add product (4:5 centre, 4:5 fill, keep original),
// for photos a store already sent. Opened by its own button, and by Approve
// while any photo is not 4:5 yet.
import { useState } from 'react';
import { useProductPhotoCrop } from '@/components/inventory/photo-crop/useProductPhotoCrop';
import { fitSavedPhotos, loadPhotoFile } from '@/lib/fitReviewPhotos';
import { isFittedPhoto } from '@/lib/productPhotoCrop';
import { uploadPhoto } from '@/lib/productPhotoUpload';

export function useFitReviewPhotos({ productId, urls, queued }: {
  productId: string;
  urls: (string | null | undefined)[];
  // Photos queued for a live product, rather than a new product's own photos.
  queued: boolean;
}) {
  const { preparePhotos, cropDialog } = useProductPhotoCrop();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The gallery the founder already decided on: Approve does not ask again.
  const [reviewed, setReviewed] = useState<string | null>(null);
  const photos = urls.flatMap((url, index) => url
    ? [{ url, endpoint: `/api/products/${productId}/approval/photo?index=${index}${queued ? '&queue=pending' : ''}` }] : []);
  const gallery = photos.map(({ url }) => url).join('\n');

  /** True once the photos are settled; false when cancelled or something failed. */
  async function fit(approving: boolean): Promise<boolean> {
    if (approving && (!photos.length || reviewed === gallery)) return true;
    setError(null);
    setStatus('Opening photos…');
    let opened = false;
    try {
      const uploaded = await fitSavedPhotos(photos.length, {
        load: (index) => loadPhotoFile(`${photos[index]!.endpoint}&original=1`, `photo-${index + 1}.webp`),
        isFitted: isFittedPhoto,
        onlyIfNeeded: approving,
        prepare: async (files, keep) => {
          opened = true;
          setStatus(null);
          const fitted = await preparePhotos(files, false, { keep, ...(approving ? { confirmLabel: `Use ${files.length === 1 ? 'photo' : 'photos'} and approve` } : {}) });
          if (fitted) setStatus('Saving photos…');
          return fitted;
        },
        upload: async (file) => (await uploadPhoto(file, 'products')).url,
      });
      if (!uploaded) { setStatus(null); return false; }
      for (const [i, url] of uploaded.entries()) {
        if (!url) continue;
        const response = await fetch(photos[i]!.endpoint, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ previousUrl: photos[i]!.url, url }),
        });
        if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'Could not save the photo.');
      }
      setReviewed(photos.map(({ url }, i) => uploaded[i] ?? url).join('\n'));
      setStatus(approving ? null : 'Photo fit saved. You can approve now.');
      return true;
    } catch (failure) {
      setStatus(null);
      const message = failure instanceof Error ? failure.message : 'Could not fit the photos.';
      // An older photo that cannot be opened here must not block approval.
      if (approving && !opened) setReviewed(gallery);
      setError(approving && !opened ? `${message} Press Approve again to approve without fitting.` : message);
      return false;
    }
  }

  return { fit, cropDialog, status, error, count: photos.length };
}

// "Improve quality": sends small product photos to /api/upload/improve before
// they are cropped, because the crop makes every photo 1000×1250. Any problem
// keeps the chosen file.
export const IMPROVE_NOTES = {
  not_needed: 'Already large enough, so quality was not changed.',
  unavailable: 'Could not improve quality, so the original photo was used.',
} as const;

export async function improvePhotos(files: File[]): Promise<{ files: File[]; note: string | null }> {
  const out: File[] = [];
  let note: string | null = null;
  // One at a time: the upscale server takes a single job.
  for (const file of files) {
    let next = file;
    try {
      const form = new FormData();
      form.append('file', file);
      const response = await fetch('/api/upload/improve', { method: 'POST', body: form });
      if (response.ok && response.headers.get('content-type') === 'image/webp') {
        next = new File([await response.blob()], `${file.name.replace(/\.[^.]+$/, '')}.webp`, { type: 'image/webp' });
      } else {
        const body = await response.json().catch(() => null);
        note = body?.upscale === 'not_needed' ? note ?? IMPROVE_NOTES.not_needed : IMPROVE_NOTES.unavailable;
      }
    } catch {
      note = IMPROVE_NOTES.unavailable;
    }
    out.push(next);
  }
  return { files: out, note };
}

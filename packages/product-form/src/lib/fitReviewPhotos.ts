/** Load, crop and upload photos in place. Null = cancelled; result[i] is null for a photo kept as it is. */
export async function fitSavedPhotos<Uploaded>(count: number, steps: {
  load: (index: number) => Promise<File>;
  isFitted: (file: File) => Promise<boolean>;
  prepare: (files: File[], keep: boolean[]) => Promise<File[] | null>;
  upload: (file: File) => Promise<Uploaded>;
  // Approving only asks when something still needs fitting.
  onlyIfNeeded?: boolean;
}): Promise<(Uploaded | null)[] | null> {
  const files = await Promise.all(Array.from({ length: count }, (_, i) => steps.load(i)));
  const keep = await Promise.all(files.map(steps.isFitted));
  if (steps.onlyIfNeeded && keep.every(Boolean)) return files.map(() => null);
  const fitted = await steps.prepare(files, keep);
  if (!fitted) return null;
  // Everything uploads before the caller swaps anything, so a failed upload
  // leaves the gallery as it was. "Keep full original" returns the same file.
  const uploaded: (Uploaded | null)[] = [];
  for (const [i, file] of fitted.entries()) uploaded.push(file === files[i] ? null : await steps.upload(file));
  return uploaded;
}

export async function loadPhotoFile(endpoint: string, name: string): Promise<File> {
  const response = await fetch(endpoint, { cache: 'no-store' });
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error ?? 'Could not open the photo.');
  const blob = await response.blob();
  return new File([blob], name, { type: blob.type });
}

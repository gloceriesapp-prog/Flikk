// Browser-only helpers for bulk upload: reading a dropped folder, shrinking a
// large photo and sending requests.
import { HttpError } from '@/lib/bulkRun';

/** Every file in a drop, folders included. */
export async function droppedFiles(data: DataTransfer): Promise<File[]> {
  // Read the entries before the first await: the list is emptied after the drop event.
  const entries = [...data.items].map((item) => item.webkitGetAsEntry()).filter((e): e is FileSystemEntry => !!e);
  const files: File[] = [];
  async function walk(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      files.push(await new Promise<File>((ok, no) => (entry as FileSystemFileEntry).file(ok, no)));
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // A folder is listed in batches until an empty one.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no));
      if (!batch.length) return;
      for (const child of batch) await walk(child);
    }
  }
  for (const entry of entries) await walk(entry);
  return files;
}

const MAX_EDGE = 2000;
const SENDABLE = ['image/jpeg', 'image/png', 'image/webp'];

/** The photo as it should be sent: large ones are shrunk here, not on the server. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new HttpError(400, `${file.name} cannot be read. Use a JPG, PNG or WebP photo.`);
  }
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
    if (scale === 1 && file.size <= 4 * 1024 * 1024 && SENDABLE.includes(file.type)) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#ffffff'; // the product card is white
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, no) => canvas.toBlob((blob) => (blob ? ok(blob) : no(new HttpError(400, `${file.name} could not be shrunk.`))), 'image/jpeg', 0.9));
  } finally {
    image.close();
  }
}

/** Like api() in types.ts, but keeps the status and never leaves the page. */
export async function send<T>(path: string, body: FormData | object): Promise<T> {
  const form = body instanceof FormData;
  const response = await fetch(path, { method: 'POST', body: form ? body : JSON.stringify(body), headers: form ? undefined : { 'Content-Type': 'application/json' } });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new HttpError(response.status, data.error ?? 'The server could not do that.');
  return data as T;
}

export function download(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

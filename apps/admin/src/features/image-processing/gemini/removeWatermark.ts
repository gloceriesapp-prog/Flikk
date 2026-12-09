import { GEMINI_TIMEOUT_MS, GEMINI_UPLOAD_BYTES, type GeminiCleanupResult, type GeminiWorkerReply } from './types';

// Worker/chunks load only after an administrator opts in. No image is sent
// to an external service; the normal authenticated upload follows cleanup.
export function removeGeminiWatermark(file: File, signal?: AbortSignal): Promise<GeminiCleanupResult> {
  signal?.throwIfAborted();
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Gemini cleanup supports JPG, PNG and WebP images.'));
  }
  if (file.size > GEMINI_UPLOAD_BYTES) {
    return Promise.reject(new Error('Choose an image under 20MB for Gemini cleanup.'));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./watermark.worker.ts', import.meta.url), { type: 'module' });
    let finished = false;
    const finish = (result?: GeminiCleanupResult, error?: Error | DOMException) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      worker.terminate();
      if (error) reject(error);
      else resolve(result!);
    };
    const abort = () => finish(undefined, new DOMException('Image preparation cancelled.', 'AbortError'));
    const timer = setTimeout(() => finish(undefined, new Error('Gemini cleanup timed out. Try a smaller image or turn this option off.')), GEMINI_TIMEOUT_MS);
    signal?.addEventListener('abort', abort, { once: true });
    worker.onerror = () => finish(undefined, new Error('Gemini cleanup could not run. Try a recent Chrome browser or turn this option off.'));
    worker.onmessage = ({ data }: MessageEvent<GeminiWorkerReply>) => {
      if (!data || !data.ok) return finish(undefined, new Error(data?.error || 'Gemini cleanup failed. No image was uploaded.'));
      if (data.status === 'unchanged') return finish({ file, status: 'unchanged' });
      if (!(data.blob instanceof Blob) || data.blob.type !== 'image/png' || data.blob.size === 0) {
        return finish(undefined, new Error('Gemini cleanup returned an invalid image. No image was uploaded.'));
      }
      finish({ file: new File([data.blob], `${file.name.replace(/\.[^.]+$/, '')}-cleaned.png`, { type: 'image/png' }), status: 'removed', ...(data.repaired ? { repaired: true } : {}) });
    };
    if (signal?.aborted) abort();
    else {
      try { worker.postMessage({ file }); }
      catch { finish(undefined, new Error('Could not prepare this image for Gemini cleanup.')); }
    }
  });
}

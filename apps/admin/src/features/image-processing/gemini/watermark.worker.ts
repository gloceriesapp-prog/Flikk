import { cleanGeminiPixels } from './cleanPixels';
import { GEMINI_MAX_PIXELS, type GeminiWorkerReply } from './types';

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<{ file: File }>) => void) | null;
  postMessage: (reply: GeminiWorkerReply) => void;
};
scope.onmessage = async ({ data }) => {
  let bitmap: ImageBitmap | undefined;
  let canvas: OffscreenCanvas | undefined;
  try {
    bitmap = await createImageBitmap(data.file, { imageOrientation: 'from-image' });
    if (bitmap.width * bitmap.height > GEMINI_MAX_PIXELS) throw new Error('Gemini cleanup supports images up to 20 megapixels.');
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('This browser cannot prepare images. Try a recent Chrome browser.');
    context.drawImage(bitmap, 0, 0);
    const cleaned = await cleanGeminiPixels(context.getImageData(0, 0, bitmap.width, bitmap.height));
    if (!cleaned) return scope.postMessage({ ok: true, status: 'unchanged' });
    context.putImageData(new ImageData(new Uint8ClampedArray(cleaned.data), cleaned.width, cleaned.height), 0, 0);
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    scope.postMessage({ ok: true, status: 'removed', blob, repaired: 'repaired' in cleaned && cleaned.repaired === true });
  } catch (error) {
    scope.postMessage({ ok: false, error: error instanceof Error ? error.message : 'Gemini cleanup failed. No image was uploaded.' });
  } finally {
    bitmap?.close();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
};

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { removeGeminiWatermark } from '../../../apps/admin/src/features/image-processing/gemini/removeWatermark';
import { GEMINI_TIMEOUT_MS, type GeminiWorkerReply } from '../../../apps/admin/src/features/image-processing/gemini/types';

class WorkerStub {
  static all: WorkerStub[] = [];
  onmessage: ((event: { data: GeminiWorkerReply }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() { WorkerStub.all.push(this); }
  reply(data: GeminiWorkerReply) { this.onmessage?.({ data }); }
}
beforeEach(() => { WorkerStub.all = []; vi.stubGlobal('Worker', WorkerStub); });
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
const source = () => new File(['original image bytes'], 'gemini.webp', { type: 'image/webp' });
it('preserves the exact file when no supported watermark is detected', async () => {
  const file = source(); const pending = removeGeminiWatermark(file);
  WorkerStub.all[0]!.reply({ ok: true, status: 'unchanged' });
  expect((await pending).file).toBe(file);
  expect(WorkerStub.all[0]!.terminate).toHaveBeenCalledOnce();
});
it('returns the cleaned PNG and leaves the original file unchanged', async () => {
  const file = source(); const pending = removeGeminiWatermark(file);
  WorkerStub.all[0]!.reply({ ok: true, status: 'removed', blob: new Blob(['cleaned bytes'], { type: 'image/png' }) });
  const result = await pending;
  expect(result.status).toBe('removed'); expect(result.file.name).toBe('gemini-cleaned.png');
  expect(result.file.type).toBe('image/png'); expect(await result.file.text()).toBe('cleaned bytes');
  expect(await file.text()).toBe('original image bytes');
});
it('fails closed on processing errors and malformed output', async () => {
  const pending = removeGeminiWatermark(source());
  WorkerStub.all[0]!.reply({ ok: false, error: 'Could not remove cleanly.' });
  await expect(pending).rejects.toThrow('Could not remove cleanly');
  const bad = removeGeminiWatermark(source());
  WorkerStub.all[1]!.reply({ ok: true, status: 'removed', blob: new Blob([], { type: 'image/png' }) });
  await expect(bad).rejects.toThrow('invalid image');
  expect(WorkerStub.all.every(worker => worker.terminate.mock.calls.length === 1)).toBe(true);
});
it('terminates processing on timeout', async () => {
  vi.useFakeTimers(); const pending = removeGeminiWatermark(source());
  const assertion = expect(pending).rejects.toThrow('timed out');
  await vi.advanceTimersByTimeAsync(GEMINI_TIMEOUT_MS); await assertion;
  expect(WorkerStub.all[0]!.terminate).toHaveBeenCalledOnce();
});
it('cancels in-flight work and rejects already cancelled uploads before starting', async () => {
  const controller = new AbortController(); const pending = removeGeminiWatermark(source(), controller.signal);
  controller.abort(); await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(WorkerStub.all[0]!.terminate).toHaveBeenCalledOnce();
  expect(() => removeGeminiWatermark(source(), controller.signal)).toThrow();
  expect(WorkerStub.all).toHaveLength(1);
});
it('rejects unsupported formats and oversize files before decoding', async () => {
  await expect(removeGeminiWatermark(new File(['svg'], 'photo.svg', { type: 'image/svg+xml' }))).rejects.toThrow('JPG, PNG and WebP');
  const large = source(); Object.defineProperty(large, 'size', { value: 21 * 1024 * 1024 });
  await expect(removeGeminiWatermark(large)).rejects.toThrow('20MB');
  expect(WorkerStub.all).toHaveLength(0);
});

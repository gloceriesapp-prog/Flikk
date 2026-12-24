'use client';

import { useEffect, useRef, useState } from 'react';
import { ProductPhotoCropDialog } from './ProductPhotoCropDialog';

/** confirmLabel names what confirming does; keep[i] starts photo i on "Keep full original". */
export type PhotoCropOptions = { confirmLabel?: string; keep?: boolean[] };

/** Cleanup, then one crop review per batch. Nothing uploads before confirmation. */
export function useProductPhotoCrop(removeWatermark = false) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [options, setOptions] = useState<PhotoCropOptions>({});
  const [processingNotice, setProcessingNotice] = useState<string | null>(null);
  const pending = useRef<((files: File[] | null) => void) | null>(null);
  const working = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => { controller.current?.abort(); pending.current?.(null); pending.current = null; }, []);

  async function preparePhotos(selected: File[], requireCleanup = false, cropOptions: PhotoCropOptions = {}) {
    if (working.current || pending.current) throw new Error('Finish the current photo preview first.');
    working.current = true;
    const operation = new AbortController();
    controller.current = operation;
    setProcessingNotice(null);
    try {
      let prepared = selected;
      if (removeWatermark) {
        setProcessingNotice('Checking Gemini watermark before cropping…');
        const { removeGeminiWatermark } = await import('@/features/image-processing/gemini/removeWatermark');
        let removed = 0, repaired = 0;
        prepared = [];
        // Bounded: one worker/image at a time, so large batches do not exhaust memory.
        for (const file of selected) {
          operation.signal.throwIfAborted();
          const result = await removeGeminiWatermark(file, operation.signal);
          if (result.status === 'removed') removed++;
          if (result.repaired) repaired++;
          prepared.push(result.file);
        }
        operation.signal.throwIfAborted();
        if (requireCleanup && !removed) throw new Error('No supported Gemini logo was detected. The saved photo has not been changed. Try the original image download.');
        const unchanged = selected.length - removed;
        setProcessingNotice(`Gemini cleanup: ${removed} removed${unchanged ? `; ${unchanged} unchanged (no supported watermark detected)` : ''}.${repaired ? ' Inset logo repaired with nearby background. Inspect the preview before confirming.' : ''}`);
      }
      operation.signal.throwIfAborted();
      return await new Promise<File[] | null>(resolve => { pending.current = resolve; setOptions(cropOptions); setFiles(prepared); });
    } catch (error) {
      if (!operation.signal.aborted) setProcessingNotice(null);
      throw error;
    } finally {
      working.current = false;
      if (controller.current === operation) controller.current = null;
    }
  }
  function finish(result: File[] | null) {
    pending.current?.(result);
    pending.current = null;
    setFiles(null);
  }
  return { preparePhotos, processingNotice, cropDialog: files && <ProductPhotoCropDialog {...options} files={files} notice={processingNotice} onComplete={finish} /> };
}

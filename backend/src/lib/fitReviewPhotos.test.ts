import { expect, it, vi } from 'vitest';
import { fitSavedPhotos } from '../../../apps/admin/src/lib/fitReviewPhotos';

const steps = (fitted: boolean[]) => ({
  load: vi.fn(async (i: number) => new File(['raw'], `${i}`)),
  isFitted: vi.fn(async (file: File) => fitted[Number(file.name)]!),
  prepare: vi.fn(async (files: File[], keep: boolean[]): Promise<File[] | null> => files.map((file, i) => keep[i] ? file : new File(['fit'], file.name))),
  upload: vi.fn(async (file: File) => `fit-${file.name}`),
});

it('uploads only refitted photos and keeps their positions', async () => {
  expect(await fitSavedPhotos(3, steps([false, true, false]))).toEqual(['fit-0', null, 'fit-2']);
});

it('skips the window while approving only when every photo is already 4:5', async () => {
  const done = steps([true, true]);
  expect(await fitSavedPhotos(2, { ...done, onlyIfNeeded: true })).toEqual([null, null]);
  expect(done.prepare).not.toHaveBeenCalled();
  const partly = steps([true, false]);
  expect(await fitSavedPhotos(2, { ...partly, onlyIfNeeded: true })).toEqual([null, 'fit-1']);
});

it('reports cancelling, and a failed upload stops before anything is swapped', async () => {
  expect(await fitSavedPhotos(1, { ...steps([false]), prepare: async () => null })).toBeNull();
  const failing = steps([false, false]);
  failing.upload.mockRejectedValueOnce(new Error('offline'));
  await expect(fitSavedPhotos(2, failing)).rejects.toThrow('offline');
});

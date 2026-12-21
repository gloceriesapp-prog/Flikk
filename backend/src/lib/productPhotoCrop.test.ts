import { afterEach, expect, it, vi } from 'vitest';
import { cropProductPhoto, DEFAULT_PHOTO_CROP, productPhotoCropRect, productPhotoAlphaBounds, productPhotoDrawPlan } from '../../../apps/admin/src/lib/productPhotoCrop';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it('fills wide and tall photos at 4:5 without distortion, centred by default', () => {
  expect(productPhotoCropRect(1920, 1080, DEFAULT_PHOTO_CROP)).toEqual({ x: 528, y: 0, width: 864, height: 1080 });
  expect(productPhotoCropRect(800, 1600, DEFAULT_PHOTO_CROP)).toEqual({ x: 0, y: 300, width: 800, height: 1000 });
  expect(productPhotoCropRect(1000, 1250, DEFAULT_PHOTO_CROP)).toEqual({ x: 0, y: 0, width: 1000, height: 1250 });
});
it('keeps every fill crop inside the source at extreme zoom and positions', () => {
  for (const [width, height] of [[200, 1000], [2000, 300], [1000, 1250]]) {
    for (const zoom of [0, 1, 2, 3, 9]) for (const x of [-10, 0, 50, 100, 120]) for (const y of [0, 50, 100]) {
      const rect = productPhotoCropRect(width!, height!, { mode: 'fill', x, y, zoom });
      expect(rect.x).toBeGreaterThanOrEqual(0); expect(rect.y).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(width! + 0.00001);
      expect(rect.y + rect.height).toBeLessThanOrEqual(height! + 0.00001);
      expect(rect.width / rect.height).toBeCloseTo(4 / 5);
    }
  }
  expect(() => productPhotoCropRect(0, 100, DEFAULT_PHOTO_CROP)).toThrow(/dimensions/);
});
it.each([[200, 1000], [2000, 300], [1000, 1250]])('centres the entire product on both axes for %s×%s', (width, height) => {
  const { source, destination: d } = productPhotoDrawPlan(width, height, DEFAULT_PHOTO_CROP);
  expect(source).toEqual({ x: 0, y: 0, width, height });
  expect(d.x * 2 + d.width).toBeCloseTo(1000); expect(d.y * 2 + d.height).toBeCloseTo(1250);
  expect(d.width / d.height).toBeCloseTo(width / height);
  expect(d.width).toBeLessThanOrEqual(880); expect(d.height).toBeLessThanOrEqual(1100);
});
it('trims asymmetric transparent margins and centres the visible subject', () => {
  const pixels = new Uint8ClampedArray(10 * 10 * 4);
  for (let y = 1; y < 5; y++) for (let x = 6; x < 9; x++) pixels[(y * 10 + x) * 4 + 3] = 255;
  const bounds = productPhotoAlphaBounds(pixels, 10, 10);
  expect(bounds).toEqual({ x: 6, y: 1, width: 3, height: 4 });
  const { source, destination: d } = productPhotoDrawPlan(10, 10, DEFAULT_PHOTO_CROP, bounds);
  expect(source).toEqual(bounds); expect(d.x + d.width / 2).toBe(500); expect(d.y + d.height / 2).toBe(625);
  expect(() => productPhotoAlphaBounds(new Uint8ClampedArray(16), 2, 2)).toThrow(/fully transparent/);
});
it('original mode returns the same file without decoding or re-encoding', async () => {
  const file = new File(['original'], 'original.png', { type: 'image/png' });
  expect(await cropProductPhoto(file, { ...DEFAULT_PHOTO_CROP, mode: 'original' })).toBe(file);
});
function browserCanvas(fail = false) {
  const drawImage = vi.fn();
  const ctx = { drawImage, imageSmoothingEnabled: false, imageSmoothingQuality: '', getImageData: (_x: number, _y: number, width: number, height: number) => {
    const data = new Uint8ClampedArray(width * height * 4); data.fill(255); return { data };
  } };
  const canvases: { width: number; height: number }[] = [];
  vi.stubGlobal('document', { createElement: () => {
    const canvas = { width: 0, height: 0, getContext: () => ctx,
      toBlob: vi.fn((done: (blob: Blob | null) => void, type: string) => {
        expect([canvas.width, canvas.height]).toEqual([1000, 1250]); done(fail ? null : new Blob(['encoded'], { type }));
      }) };
    canvases.push(canvas); return canvas;
  } });
  vi.stubGlobal('Image', class { naturalWidth = 1920; naturalHeight = 1080; src = ''; decode = async () => {}; });
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  return { canvases, drawImage, revoke };
}
it.each(['image/jpeg', 'image/png'])('exports centred 1000×1250 with transparency and frees resources: %s', async type => {
  const { canvases, drawImage, revoke } = browserCanvas();
  const result = await cropProductPhoto(new File(['source'], 'scene.jpg', { type }), DEFAULT_PHOTO_CROP);
  const draw = drawImage.mock.calls.at(-1)!.slice(1);
  [0, 0, 1920, 1080, 60, 377.5, 880, 495].forEach((value, index) => expect(draw[index]).toBeCloseTo(value));
  expect(result.type).toBe(type === 'image/png' ? 'image/png' : 'image/webp');
  expect(revoke).toHaveBeenCalledWith('blob:test');
  expect(canvases.every(c => c.width === 0 && c.height === 0)).toBe(true);
});
it('exports the explicitly selected fill crop using the same 4:5 geometry', async () => {
  const { drawImage } = browserCanvas();
  await cropProductPhoto(new File(['source'], 'scene.jpg', { type: 'image/jpeg' }), { ...DEFAULT_PHOTO_CROP, mode: 'fill' });
  expect(drawImage.mock.calls.at(-1)!.slice(1)).toEqual([528, 0, 864, 1080, 0, 0, 1000, 1250]);
});
it('releases image resources on encoding failure and stops cancelled batches', async () => {
  const { revoke, canvases } = browserCanvas(true);
  const file = new File(['source'], 'scene.jpg', { type: 'image/jpeg' });
  await expect(cropProductPhoto(file, DEFAULT_PHOTO_CROP)).rejects.toThrow(/Could not crop/);
  expect(revoke).toHaveBeenCalled(); expect(canvases.every(c => c.width === 0)).toBe(true);
  const controller = new AbortController(); controller.abort();
  await expect(cropProductPhoto(file, DEFAULT_PHOTO_CROP, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
});

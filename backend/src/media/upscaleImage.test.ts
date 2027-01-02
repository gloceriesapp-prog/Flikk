import { afterEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { improvePhoto, upscaleImage } from '../../../packages/server-media/upscaleImage.cjs';
import { toImprovedProductWebp, toProductWebp } from '../utils/image.js';

const picture = (width: number, height: number, alpha = 1) => sharp({ create: { width, height, channels: 4, background: { r: 60, g: 130, b: 30, alpha } } }).png().toBuffer();
const URL_ = 'http://upscale.test';
const reply = (body: Buffer, status = 200) => vi.fn(async () => new Response(new Uint8Array(body), { status })) as unknown as typeof fetch;

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('improvePhoto', () => {
  it('applies a 2x reply to a small photo', async () => {
    const out = await improvePhoto(sharp, await picture(300, 200), { url: URL_, fetch: reply(await picture(600, 400)) });
    expect(out.upscale).toBe('applied');
    expect((await sharp(out.bytes).metadata()).width).toBe(600);
  });

  it('does not call the server for a large photo', async () => {
    const fetch = reply(await picture(10, 10));
    const input = await picture(800, 400);
    expect(await improvePhoto(sharp, input, { url: URL_, fetch })).toEqual({ bytes: input, upscale: 'not_needed' });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['no address', undefined, reply(Buffer.from('x'))],
    ['an error reply', URL_, reply(Buffer.from('busy'), 429)],
    ['a reply that is not an image', URL_, reply(Buffer.from('nonsense'))],
    ['a failing connection', URL_, vi.fn(async () => { throw new Error('down'); }) as unknown as typeof globalThis.fetch],
  ])('keeps the original with %s', async (_name, url, fetch) => {
    vi.stubEnv('UPSCALE_URL', '');
    const input = await picture(300, 200);
    expect(await improvePhoto(sharp, input, { url, fetch })).toEqual({ bytes: input, upscale: 'unavailable' });
  });

  it('rejects a reply of the wrong size', async () => {
    expect(await upscaleImage(sharp, await picture(300, 200), { url: URL_, fetch: reply(await picture(900, 600)) })).toBeNull();
  });

  it('gives up after the timeout', async () => {
    const hang = ((_: string, init: RequestInit) => new Promise((_resolve, fail) => init.signal!.addEventListener('abort', () => fail(new Error('aborted'))))) as unknown as typeof fetch;
    expect(await upscaleImage(sharp, await picture(300, 200), { url: URL_, fetch: hang, timeoutMs: 20 })).toBeNull();
  });
});

describe('product photo upload', () => {
  it('is unchanged and calls nothing when not asked', async () => {
    const fetch = reply(Buffer.from('x'));
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('UPSCALE_URL', URL_);
    const input = await picture(300, 200);
    const out = await toImprovedProductWebp(input, false);
    expect(out).toEqual({ bytes: await toProductWebp(input) });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps transparency after upscaling', async () => {
    vi.stubEnv('UPSCALE_URL', URL_);
    const half = (size: number) => sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite([{ input: { create: { width: size / 2, height: size / 2, channels: 4, background: '#3c821e' } } }]).png().toBuffer();
    vi.stubGlobal('fetch', reply(await half(600)));
    const out = await toImprovedProductWebp(await half(300), true);
    expect(out.upscale).toBe('applied');
    expect((await sharp(out.bytes).stats()).isOpaque).toBe(false);
  });

  it('still uploads when the server is down', async () => {
    vi.stubEnv('UPSCALE_URL', URL_);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
    const out = await toImprovedProductWebp(await picture(300, 200), true);
    expect(out.upscale).toBe('unavailable');
    expect((await sharp(out.bytes).metadata()).width).toBe(300);
  });
});

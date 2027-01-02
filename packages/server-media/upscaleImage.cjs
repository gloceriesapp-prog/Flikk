'use strict';
// Optional 2x "Improve quality" for small product photos, through the server in
// workers/upscale-server. Like removeBackground.cjs: with UPSCALE_URL unset, a
// timeout, a bad reply or any error it gives nothing back and the caller keeps
// the original. It never fails an upload. sharp is passed in.
const UNDER_PX = 800; // only photos whose longer side is shorter than this
const TIMEOUT_MS = 25_000;
const MAX_REPLY_BYTES = 16 * 1024 * 1024;
const FORMATS = ['jpeg', 'png', 'webp'];

// Size of a photo we may upscale, else null. Invalid files stay with the
// caller's own checks, which reject them as before.
async function eligible(sharp, bytes) {
  try {
    const meta = await sharp(bytes, { limitInputPixels: 20_000_000, animated: false, failOn: 'warning' }).metadata();
    if (!FORMATS.includes(meta.format) || (meta.pages ?? 1) > 1 || !meta.width || !meta.height) return null;
    return Math.max(meta.width, meta.height) < UNDER_PX ? { width: meta.width, height: meta.height } : null;
  } catch {
    return null;
  }
}

async function upscaleImage(sharp, bytes, options = {}) {
  const url = options.url ?? process.env.UPSCALE_URL;
  if (!url || !Buffer.isBuffer(bytes) || !bytes.length) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? TIMEOUT_MS);
  try {
    const size = await eligible(sharp, bytes);
    if (!size) return null;
    const response = await (options.fetch ?? fetch)(`${url.replace(/\/+$/, '')}/upscale`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(bytes), signal: controller.signal,
    });
    if (!response.ok || Number(response.headers?.get('content-length') ?? 0) > MAX_REPLY_BYTES) return null;
    const out = Buffer.from(await response.arrayBuffer());
    if (!out.length || out.length > MAX_REPLY_BYTES) return null;
    // It must be the same picture at twice the size (the server turns EXIF first).
    const meta = await sharp(out, { limitInputPixels: 20_000_000, animated: false }).metadata();
    const sides = [meta.width, meta.height].sort((a, b) => a - b);
    const wanted = [size.width * 2, size.height * 2].sort((a, b) => a - b);
    return sides[0] === wanted[0] && sides[1] === wanted[1] ? out : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// What an upload should work on, and what to tell the person who asked.
async function improvePhoto(sharp, bytes, options = {}) {
  if (!(await eligible(sharp, bytes))) return { bytes, upscale: 'not_needed' };
  const out = await upscaleImage(sharp, bytes, options);
  return out ? { bytes: out, upscale: 'applied' } : { bytes, upscale: 'unavailable' };
}

module.exports = { upscaleImage, improvePhoto, UNDER_PX };

'use strict';
// Background removal through a rembg HTTP server (`rembg s`, see infra/rembg).
// Optional by design: with REMBG_URL unset, a timeout, a non-2xx reply or any
// error it returns null and the caller keeps the original. It never fails an
// upload. The reply is a PNG with a transparent background.
const DEFAULT_MODEL = 'isnet-general-use';
async function removeBackground(bytes, options = {}) {
  const url = options.url ?? process.env.REMBG_URL;
  const model = options.model ?? process.env.REMBG_MODEL ?? DEFAULT_MODEL;
  const fetchImpl = options.fetch ?? fetch;
  if (!url || !Buffer.isBuffer(bytes) || !bytes.length) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);
  try {
    const form = new FormData();
    form.append('file', new Blob([bytes]), 'image');
    form.append('model', model);
    const response = await fetchImpl(`${url.replace(/\/+$/, '')}/api/remove`, { method: 'POST', body: form, signal: controller.signal });
    if (!response.ok) return null;
    const out = Buffer.from(await response.arrayBuffer());
    return out.length ? out : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
module.exports = { removeBackground, DEFAULT_MODEL };

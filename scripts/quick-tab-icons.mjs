// Uses the repo's existing Sharp installation; no new image/native dependency.
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../apps/admin/package.json', import.meta.url));
const sharp = require('sharp');
const MAX_BYTES = 10 * 1024;

export async function exportQuickTabIcon(input) {
  const source = sharp(input, { limitInputPixels: 20_000_000, animated: false }).rotate();
  const meta = await source.metadata();
  if (meta.width !== 512 || meta.height !== 512 || meta.format !== 'png' || !meta.hasAlpha || (meta.pages ?? 1) > 1)
    throw new Error('Use a single transparent 512 x 512 PNG master.');
  const { data, info } = await source.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let left = 512, top = 512, right = -1, bottom = -1;
  let transparent = false;
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const alpha = data[(y * info.width + x) * 4 + 3];
    if (alpha < 255) transparent = true;
    if (alpha <= 3) continue;
    left = Math.min(left, x); top = Math.min(top, y);
    right = Math.max(right, x); bottom = Math.max(bottom, y);
  }
  if (right < left || !transparent) throw new Error('Master must contain visible artwork on a transparent canvas.');
  // Normalize the actual alpha bounds once at export, never during app rendering.
  const object = await sharp(input).extract({ left, top, width: right - left + 1, height: bottom - top + 1 })
    .resize(430, 430, { fit: 'inside' }).png().toBuffer();
  const objectMeta = await sharp(object).metadata();
  const master = await sharp({ create: { width: 512, height: 512, channels: 4, background: '#00000000' } })
    .composite([{ input: object, left: Math.round((512 - objectMeta.width) / 2), top: 471 - objectMeta.height }])
    .png().toBuffer();
  for (const quality of [80, 76, 72]) {
    const webp = await sharp(master).resize(132, 132).webp({ quality, effort: 6, alphaQuality: 100 }).toBuffer();
    if (webp.length < MAX_BYTES) return { master, webp, quality };
  }
  throw new Error('Icon exceeds 10 KB at quality 72. Simplify the artwork instead of reducing clarity further.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const [input, output] = process.argv.slice(2);
  if (!input || !output) throw new Error('Usage: node scripts/quick-tab-icons.mjs master.png output/fresh');
  const result = await exportQuickTabIcon(await readFile(input));
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(`${output}.master.png`, result.master);
  await writeFile(`${output}.132.webp`, result.webp);
  console.log(`Exported 512px transparent master + 132px WebP (${result.webp.length} bytes, quality ${result.quality}).`);
}

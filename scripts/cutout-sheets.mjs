// Before/after sheets for refineCutout, on white, black and green so halos
// show. Local files only.
//   node scripts/cutout-sheets.mjs PHOTOS_DIR CUTOUTS_DIR OUT_DIR
// CUTOUTS_DIR holds <photo name>.png, e.g. one variant folder written by
// workers/image-cutout/compare.py. Keep all three folders outside the repo.
import { createRequire } from 'node:module';
import { mkdir, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(new URL('../backend/package.json', import.meta.url));
const sharp = require('sharp');
const { refineCutout } = require('../packages/server-media/refineCutout.cjs');

const [photos, cutouts, out] = process.argv.slice(2).map(dir => path.resolve(dir));
if (!out) { console.error('usage: node scripts/cutout-sheets.mjs PHOTOS_DIR CUTOUTS_DIR OUT_DIR'); process.exit(1); }
const repo = path.resolve(new URL('..', import.meta.url).pathname);
if (out === repo || out.startsWith(repo + path.sep)) { console.error('Write the sheets outside the repo: it is public.'); process.exit(1); }
await mkdir(out, { recursive: true });

const CELL = 700;
const GROUNDS = ['#ffffff', '#000000', '#1faa3c'];
const tile = async (image, background) => sharp({ create: { width: CELL, height: CELL, channels: 4, background } })
  .composite([{ input: await sharp(image).resize(CELL, CELL, { fit: 'inside' }).png().toBuffer() }]).png().toBuffer();

for (const file of (await readdir(photos)).filter(name => /\.(jpe?g|png|webp)$/i.test(name)).sort()) {
  const name = path.parse(file).name;
  const original = await readFile(path.join(photos, file));
  const cutout = await readFile(path.join(cutouts, `${name}.png`)).catch(() => null);
  if (!cutout) { console.log(`${name}: no cut-out, skipped`); continue; }
  const started = Date.now();
  const refined = await refineCutout(sharp, original, cutout);
  console.log(`${name}: ${refined ? 'refined' : 'kept as rembg gave it'} in ${Date.now() - started} ms`);
  // Rows: white, black, green. Columns: before, after.
  const cells = [];
  for (const [row, ground] of GROUNDS.entries())
    for (const [column, image] of [cutout, refined ?? cutout].entries())
      cells.push({ input: await tile(image, ground), left: column * (CELL + 20), top: row * (CELL + 20) });
  await sharp({ create: { width: CELL * 2 + 20, height: CELL * 3 + 40, channels: 3, background: '#888888' } })
    .composite(cells).png().toFile(path.join(out, `${name}.png`));
}

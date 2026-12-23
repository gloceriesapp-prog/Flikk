// Uploads the files recovered from the founder's Mac to glocr-main while
// gloceries-mumbai is locked. manifest.json marks each as "original" (checksum
// equal to the locked file) or "stand-in" (a similar picture at the same path).
// copy-files.sh later overwrites every one with the real file.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const { createClient } = createRequire(new URL('../../package.json', import.meta.url))('@supabase/supabase-js');
const url = process.env.NEW_SUPABASE_URL;
if (new URL(url).hostname !== 'xzaldrqsrvwmxntgrvgc.supabase.co') throw new Error('Not glocr-main; nothing uploaded.');
const dir = process.argv[2];
const files = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
const { storage } = createClient(url, process.env.NEW_SERVICE_KEY, { auth: { persistSession: false } });
const md5 = (bytes) => createHash('md5').update(bytes).digest('hex');
let done = 0;
const failed = [];
async function worker() {
  for (let file = files.shift(); file; file = files.shift()) {
    const name = `${file.bucket}/${file.path}`;
    try {
      const bytes = readFileSync(join(dir, file.bucket, file.path));
      if (md5(bytes) !== file.md5) throw new Error('local file changed');
      const { error } = await storage.from(file.bucket).upload(file.path, bytes, { contentType: file.type, upsert: true });
      if (error) throw error;
      const saved = await storage.from(file.bucket).info(file.path);
      if (saved.error) throw saved.error;
      if (saved.data.size !== bytes.length) throw new Error('saved size differs');
      done += 1;
    } catch (error) { failed.push(`${name}: ${error.message}`); }
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`Uploaded and checked ${done} files`);
if (failed.length) { console.error(`FAILED:\n${failed.join('\n')}`); process.exit(1); }

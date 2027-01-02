// TEST ONLY. Preload into a local Next server so photo uploads go to a folder
// instead of R2:
//   MEDIA_STUB_DIR=/some/tmp NODE_OPTIONS="--require <this file>" next start
// Refuses to run unless the database is on this machine.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const dir = process.env.MEDIA_STUB_DIR;
const base = process.env.R2_PUBLIC_BASE_URL;
if (dir && base) {
  if (!/^http:\/\/127\.0\.0\.1:/.test(process.env.NEXT_PUBLIC_SUPABASE_URL || '')) throw new Error('local-media-stub: local database only');
  // The admin app loads its own copy and the backend code it imports loads
  // backend's, so every copy found is replaced.
  const copies = new Set();
  for (const from of [process.cwd(), path.join(__dirname, '..')]) {
    try { copies.add(require(require.resolve('@aws-sdk/client-s3', { paths: [from] })).S3Client); } catch { /* not there */ }
  }
  if (copies.size) {
    for (const S3Client of copies) S3Client.prototype.send = async function send(command) {
      const file = path.join(dir, command.input.Key);
      if (command.constructor.name === 'DeleteObjectCommand') fs.rmSync(file, { force: true });
      else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, command.input.Body); }
      return {};
    };
    const real = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = String(input && input.url ? input.url : input);
      if (!url.startsWith(`${base}/`)) return real(input, init);
      const found = fs.existsSync(path.join(dir, url.slice(base.length + 1)));
      return new Response(null, { status: found ? 200 : 404, headers: { 'content-type': 'image/webp' } });
    };
  }
}

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { removeBackground } = require('./removeBackground.cjs');
const photo = Buffer.from('photo');

test('returns the cut-out from the rembg server', async () => {
  let called;
  const out = await removeBackground(photo, { url: 'http://rembg.internal/', model: 'birefnet-general', fetch: async (url, init) => {
    called = { url, model: init.body.get('model') };
    return new Response(Buffer.from('png'), { status: 200 });
  } });
  assert.deepEqual(called, { url: 'http://rembg.internal/api/remove', model: 'birefnet-general' });
  assert.equal(out.toString(), 'png');
});

test('unset URL returns null without calling anything', async () => {
  const out = await removeBackground(photo, { url: '', fetch: async () => assert.fail('must not call') });
  assert.equal(out, null);
});

test('a timeout returns null instead of failing the upload', async () => {
  const out = await removeBackground(photo, { url: 'http://rembg.internal', timeoutMs: 20, fetch: (_url, init) => new Promise((_, reject) =>
    init.signal.addEventListener('abort', () => reject(init.signal.reason))) });
  assert.equal(out, null);
});

test('a server error or empty reply returns null', async () => {
  assert.equal(await removeBackground(photo, { url: 'http://x', fetch: async () => new Response('no', { status: 500 }) }), null);
  assert.equal(await removeBackground(photo, { url: 'http://x', fetch: async () => new Response(Buffer.alloc(0)) }), null);
});

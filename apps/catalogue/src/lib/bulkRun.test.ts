import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HttpError, photoCache, runQueue, withRetry } from './bulkRun.ts';

const now = () => Promise.resolve();

test('three at a time, and one failure does not stop the rest', async () => {
  let active = 0;
  let most = 0;
  const done: number[] = [];
  const failed: string[] = [];
  await runQueue([1, 2, 3, 4, 5, 6, 7], async (n) => {
    most = Math.max(most, ++active);
    await new Promise((r) => setTimeout(r, 2));
    active--;
    if (n === 2) throw new HttpError(400, 'bad photo');
    done.push(n);
  }, { onFailed: (n, reason) => failed.push(`${n} ${reason}`), onSignedOut: () => assert.fail() });
  assert.equal(most, 3);
  assert.equal(done.length, 6);
  assert.deepEqual(failed, ['2 bad photo']);
});

test('retries a lost connection or server error, not a refusal', async () => {
  let calls = 0;
  assert.equal(await withRetry(async () => { if (++calls < 3) throw new Error('offline'); return calls; }, now), 3);
  calls = 0;
  await assert.rejects(withRetry(async () => { calls++; throw new HttpError(503, 'busy'); }, now), /busy/);
  assert.equal(calls, 3);
  calls = 0;
  await assert.rejects(withRetry(async () => { calls++; throw new HttpError(400, 'no'); }, now), /no/);
  assert.equal(calls, 1);
});

test('signing out pauses without marking products failed; running again finishes them', async () => {
  const saved = new Set<number>();
  let signedIn = false;
  let signOuts = 0;
  const work = async (n: number) => {
    if (saved.has(n)) return;
    if (!signedIn && n >= 3) throw new HttpError(401, 'Sign in');
    saved.add(n);
  };
  const run = () => runQueue([1, 2, 3, 4, 5, 6], work, { onFailed: () => assert.fail(), onSignedOut: () => signOuts++ });
  await run();
  assert.equal(signOuts, 1);
  assert.equal(saved.size, 2);
  signedIn = true;
  await run();
  assert.equal(saved.size, 6);
});

test('a photo is uploaded once, and not again after a restart', async () => {
  let uploads = 0;
  const known: Record<string, string> = { old: 'url-old' };
  const photo = photoCache(known, async (id) => { uploads++; if (id === 'flaky' && uploads === 1) throw new Error('x'); return `url-${id}`; });
  await assert.rejects(photo('flaky'));
  assert.equal(await photo('flaky'), 'url-flaky');
  assert.deepEqual(await Promise.all([photo('a'), photo('a'), photo('old')]), ['url-a', 'url-a', 'url-old']);
  assert.equal(uploads, 3);
});

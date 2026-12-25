import test from 'node:test';
import assert from 'node:assert/strict';
import { commerceApi } from '../src/features/commerce/api';

test('a request the page moved on from is ignored, never cancelled or reported', async () => {
  const real = globalThis.fetch;
  let used: AbortSignal | null | undefined;
  globalThis.fetch = async (_input, init) => {
    used = init?.signal;
    return new Response('{}', { status: 200 });
  };
  try {
    const controller = new AbortController();
    let settled = false;
    void commerceApi('/x', { signal: controller.signal }).finally(() => (settled = true));
    controller.abort();
    await new Promise((done) => setTimeout(done, 20));
    assert.equal(settled, false);
    assert.equal(used?.aborted, false);
  } finally {
    globalThis.fetch = real;
  }
});

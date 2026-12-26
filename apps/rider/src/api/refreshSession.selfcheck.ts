// A rider on a weak signal must stay signed in: only a rejected token ends the
// session. `npx tsx src/api/refreshSession.selfcheck.ts` from apps/rider.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { requestSessionRefresh } from '../../../../packages/shared/src/auth/refreshSession';

async function main() {
  const reply = (status: number) => { globalThis.fetch = (async () => ({ status, ok: false })) as unknown as typeof fetch; };
  for (const status of [429, 500, 503]) {
    reply(status);
    await assert.rejects(requestSessionRefresh('https://api.example.com', 't'), { code: 'REFRESH_UNAVAILABLE' });
  }
  globalThis.fetch = (async () => { throw new TypeError('offline'); }) as unknown as typeof fetch;
  await assert.rejects(requestSessionRefresh('https://api.example.com', 't'), { code: 'NETWORK_ERROR' });
  reply(401);
  assert.equal(await requestSessionRefresh('https://api.example.com', 't'), null);
  // The rider client has to use it, not its own catch-everything version.
  assert.match(readFileSync('src/api/client.ts', 'utf8'), /await requestSessionRefresh\(API_URL, refreshToken\)/);
  console.log('refreshSession selfcheck passed');
}
void main().catch((error) => { console.error(error); process.exit(1); });

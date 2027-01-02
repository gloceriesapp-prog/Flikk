import assert from 'node:assert/strict';
import { createOutbox, isRetryable, retryDelayMs, type PendingAction } from './outbox';

const offline = Object.assign(new Error('offline'), { status: 0 });
const refused = Object.assign(new Error('refused'), { status: 409 });

function harness() {
  const state = {
    owner: 'rider-a' as string | null,
    saved: {} as Record<string, string>,
    pending: null as PendingAction | null,
    failures: [] as (Error | null)[],
    sent: 0,
    applied: [] as string[],
    rejected: 0,
    timer: null as (() => void) | null,
  };
  const deps = {
    owner: () => state.owner,
    send: async () => {
      state.sent += 1;
      const failure = state.failures.shift();
      if (failure) throw failure;
    },
    applied: (a: PendingAction) => void state.applied.push(a.kind),
    rejected: () => void (state.rejected += 1),
    changed: (p: PendingAction | null) => void (state.pending = p),
    read: async (owner: string) => state.saved[owner] ?? null,
    write: async (owner: string, v: string | null) => {
      if (v === null) delete state.saved[owner];
      else state.saved[owner] = v;
    },
    schedule: (run: () => void) => {
      state.timer = run;
      return () => void (state.timer = null);
    },
  };
  return { state, deps, outbox: createOutbox(deps) };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const pickup = { orderId: 'o1', kind: 'pickup' as const };

async function main() {
  assert.deepEqual([0, 1, 2, 3, 9].map(retryDelayMs), [2000, 4000, 8000, 30000, 30000]);
  for (const status of [0, 401, 408, 429, 500, 503]) assert.equal(isRetryable({ status }), true);
  for (const status of [400, 403, 404, 409]) assert.equal(isRetryable({ status }), false);
  assert.equal(isRetryable(new Error('bug')), false);

  {
    const { state, outbox } = harness();
    await outbox.submit(pickup);
    assert.deepEqual([state.applied, state.pending, state.saved], [['pickup'], null, {}]);
  }
  {
    // No reply: kept, not applied, next step blocked; the resend finishes it.
    const { state, outbox } = harness();
    state.failures = [offline];
    await outbox.submit(pickup);
    assert.equal(state.pending?.orderId, 'o1');
    assert.ok(state.saved['rider-a']);
    assert.deepEqual(state.applied, []);
    await assert.rejects(outbox.submit({ orderId: 'o1', kind: 'arrive' }), /Still sending/);
    state.timer!();
    await settle();
    assert.deepEqual([state.applied, state.pending, state.saved, state.sent], [['pickup'], null, {}, 2]);
  }
  {
    // Refused at once: thrown to the caller and dropped.
    const { state, outbox } = harness();
    state.failures = [refused];
    await assert.rejects(outbox.submit(pickup), /refused/);
    assert.deepEqual([state.applied, state.pending, state.saved, state.rejected], [[], null, {}, 0]);
  }
  {
    // Refused on a resend: reported once, dropped.
    const { state, outbox } = harness();
    state.failures = [offline, refused];
    await outbox.submit(pickup);
    await outbox.flush();
    assert.deepEqual([state.rejected, state.pending, state.saved, state.timer], [1, null, {}, null]);
  }
  {
    // Restart: the saved step is loaded and sent, but never under another rider.
    const first = harness();
    first.state.failures = [offline];
    await first.outbox.submit(pickup);
    first.outbox.reset();
    assert.equal(first.state.pending, null);

    const other = createOutbox(first.deps);
    first.state.owner = 'rider-b';
    await other.load();
    await other.flush();
    assert.equal(first.state.sent, 1);
    assert.ok(first.state.saved['rider-a']);

    first.state.owner = 'rider-a';
    const again = createOutbox(first.deps);
    await again.load();
    await again.flush();
    assert.deepEqual([first.state.applied, first.state.saved, first.state.sent], [['pickup'], {}, 2]);
  }
  {
    // Session ended without a sign-out: the next rider is not blocked, and
    // their steps do not erase the first rider's.
    const { state, outbox } = harness();
    state.failures = [offline];
    await outbox.submit(pickup);
    state.owner = 'rider-b';
    await outbox.submit({ orderId: 'o2', kind: 'deliver' });
    assert.deepEqual([state.applied, state.pending, Object.keys(state.saved)], [['deliver'], null, ['rider-a']]);
  }
  {
    // Giving up on a step frees the slide; a reply still in flight changes nothing.
    const { state, outbox } = harness();
    state.failures = [offline];
    await outbox.submit(pickup);
    await outbox.discard();
    assert.deepEqual([state.applied, state.pending, state.saved, state.timer], [[], null, {}, null]);
    await outbox.submit(pickup);
    assert.deepEqual(state.applied, ['pickup']);
  }
  {
    const { state, outbox } = harness();
    state.saved['rider-a'] = 'not json';
    await outbox.load();
    assert.deepEqual([state.pending, state.saved], [null, {}]);
  }
  console.log('outbox selfcheck passed');
}

void main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

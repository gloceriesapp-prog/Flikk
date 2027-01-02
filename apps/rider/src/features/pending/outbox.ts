// A trip step the rider has slid but the server has not confirmed. It is saved
// on the phone and resent until the server answers, so a lost reply on a weak
// network does not lose the step. The server accepts a repeat (orders.ts), so
// sending twice is safe. One step at a time: the next slide waits.

export type PendingKind = 'pickup' | 'arrive' | 'deliver' | 'fail';

export interface PendingAction {
  // The signed-in rider's phone: never sent under another account.
  owner: string;
  orderId: string;
  kind: PendingKind;
  reason?: string;
}

const RETRY_DELAYS_MS = [2_000, 4_000, 8_000, 30_000];

export const retryDelayMs = (tries: number): number => RETRY_DELAYS_MS[Math.min(tries, RETRY_DELAYS_MS.length - 1)]!;

// Status 0 is no reply at all. 401 waits for the same rider to sign in again.
// Any other 4xx is the server saying no: resending cannot change that.
export function isRetryable(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  return typeof status === 'number' && (status === 0 || status === 401 || status === 408 || status === 429 || status >= 500);
}

interface OutboxDeps {
  owner: () => string | null;
  send: (action: PendingAction) => Promise<void>;
  applied: (action: PendingAction) => void;
  // A later resend was refused. The first send throws to its caller instead.
  rejected: (err: unknown) => void;
  changed: (pending: PendingAction | null) => void;
  // One saved step per rider, so a second rider never overwrites the first's.
  read: (owner: string) => Promise<string | null>;
  write: (owner: string, value: string | null) => Promise<void>;
  // Runs `run` after `ms`; returns the cancel function.
  schedule: (run: () => void, ms: number) => () => void;
}

export function createOutbox(deps: OutboxDeps) {
  let current: PendingAction | null = null;
  let inFlight: Promise<void> | null = null;
  let cancelTimer: (() => void) | null = null;
  let tries = 0;

  function stopTimer() {
    cancelTimer?.();
    cancelTimer = null;
  }

  // Drops what is in memory. An answer still on its way is ignored.
  function release() {
    stopTimer();
    current = null;
    inFlight = null;
    deps.changed(null);
  }

  // A step left by another account (its session ended without a sign-out)
  // must not block this one. Its saved copy stays.
  function releaseIfNotMine() {
    if (current && current.owner !== deps.owner()) release();
  }

  async function forget(action: PendingAction) {
    await deps.write(action.owner, null).catch((err: unknown) => console.warn('Could not clear the sent step', err));
    if (current !== action) return;
    current = null;
    deps.changed(null);
  }

  async function send() {
    const action = current;
    if (!action || action.owner !== deps.owner()) return;
    stopTimer();
    try {
      await deps.send(action);
    } catch (err) {
      if (current !== action) return;
      if (isRetryable(err)) {
        cancelTimer = deps.schedule(() => void flush(), retryDelayMs(tries++));
        return;
      }
      await forget(action);
      throw err;
    }
    if (current !== action) return;
    deps.applied(action);
    await forget(action);
  }

  function attempt(): Promise<void> {
    const run: Promise<void> = (inFlight ??= send().finally(() => {
      if (inFlight === run) inFlight = null;
    }));
    return run;
  }

  async function flush(): Promise<void> {
    releaseIfNotMine();
    if (inFlight) return;
    await attempt().catch(deps.rejected);
  }

  return {
    flush,
    // Resolves when the server confirmed the step or it is queued for resending;
    // throws when the server refused it.
    async submit(step: Omit<PendingAction, 'owner'>): Promise<void> {
      releaseIfNotMine();
      if (current) throw new Error('Still sending your last update. Wait for it to finish.');
      const owner = deps.owner();
      if (!owner) throw new Error('Please sign in again.');
      current = { ...step, owner };
      inFlight = null;
      tries = 0;
      deps.changed(current);
      await deps.write(owner, JSON.stringify(current)).catch((err: unknown) => console.warn('Could not save the step', err));
      await attempt();
    },
    // After a restart: pick up the saved step of this rider.
    async load(): Promise<void> {
      releaseIfNotMine();
      const owner = deps.owner();
      if (current || !owner) return;
      const raw = await deps.read(owner).catch(() => null);
      if (!raw || current) return;
      let saved: PendingAction;
      try {
        saved = JSON.parse(raw) as PendingAction;
      } catch {
        await deps.write(owner, null).catch(() => {});
        return;
      }
      if (saved.owner !== deps.owner()) return;
      current = saved;
      tries = 0;
      deps.changed(current);
    },
    // Sign-out: stop resending, but keep the saved step for this rider's return.
    reset: release,
    // The rider gives up on a step the server keeps failing. They can slide again.
    async discard(): Promise<void> {
      const action = current;
      if (!action) return;
      release();
      await deps.write(action.owner, null).catch(() => {});
    },
  };
}

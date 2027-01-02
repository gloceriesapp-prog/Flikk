// The upload queue: a few at a time, failures retried, one failure never stops
// the rest, and a sign-in that expired pauses it. Pure (bulkRun.test.ts).

/** An answer from the server. Anything else thrown is a lost connection. */
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export const isSignedOut = (error: unknown) => error instanceof HttpError && error.status === 401;
const temporary = (error: unknown) => !(error instanceof HttpError) || error.status === 429 || error.status >= 500;
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

export async function withRetry<T>(work: () => Promise<T>, wait: (ms: number) => Promise<unknown> = sleep, attempts = 3): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await work();
    } catch (error) {
      if (attempt >= attempts || !temporary(error)) throw error;
      await wait(1000 * 2 ** (attempt - 1));
    }
  }
}

export async function runQueue<T>(items: T[], work: (item: T) => Promise<void>, options: {
  concurrency?: number;
  stopped?: () => boolean;
  onFailed: (item: T, reason: string) => void;
  onSignedOut: () => void;
}): Promise<void> {
  let next = 0;
  let signedOut = false;
  const lane = async () => {
    while (next < items.length && !signedOut && !options.stopped?.()) {
      const item = items[next++];
      try {
        await work(item);
      } catch (error) {
        // Not a failed product: it is picked up again after signing in.
        if (isSignedOut(error)) { if (!signedOut) options.onSignedOut(); signedOut = true; }
        else options.onFailed(item, error instanceof HttpError ? error.message : 'No connection. Run the upload again.');
      }
    }
  };
  await Promise.all(Array.from({ length: options.concurrency ?? 3 }, lane));
}

/** One upload per photo file, however many products use it; a failure can be retried. */
export function photoCache(known: Record<string, string>, upload: (id: string) => Promise<string>) {
  const pending = new Map<string, Promise<string>>();
  return (id: string): Promise<string> => {
    if (known[id]) return Promise.resolve(known[id]);
    let job = pending.get(id);
    if (!job) {
      job = upload(id).then((url) => { known[id] = url; return url; }).finally(() => pending.delete(id));
      pending.set(id, job);
    }
    return job;
  };
}

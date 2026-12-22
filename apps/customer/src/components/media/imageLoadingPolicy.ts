export interface ImageLoadingPolicy { concurrency: number; pendingLimit: number; secondary: boolean }

export function imageLoadingPolicy(memoryBytes: number | null, metered: boolean, memoryWarning: boolean): ImageLoadingPolicy {
  const constrained = memoryWarning || metered || (memoryBytes != null && memoryBytes <= 3 * 1024 ** 3);
  return { concurrency: constrained ? 1 : 2, pendingLimit: constrained ? 12 : 32, secondary: !constrained };
}

// Viewability boundaries estimate travel speed without JS work on every frame.
export function imageLookaheadRange(first: number, last: number, previous: { first: number; time: number }, now: number, base: number) {
  const elapsed = Math.max(1, now - previous.time);
  const delta = first - previous.first;
  const count = Math.min(16, base * (elapsed < 1500 && Math.abs(delta) * 1000 / elapsed > 6 ? 2 : 1));
  return delta < 0 ? { from: Math.max(0, first - count), count: Math.min(first, count), backwards: true }
    : { from: last + 1, count, backwards: false };
}

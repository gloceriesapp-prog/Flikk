/** "45" or "45–60", or nothing for a window that can't be promised. Never shortens it. */
export function etaRange({ min, max }: { min: number; max: number }): string | undefined {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min <= 0 || max < min) return undefined;
  return min === max ? String(min) : `${min}–${max}`;
}

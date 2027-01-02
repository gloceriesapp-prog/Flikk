// One smooth colour curve down the screen. `u` counts delivery-header heights:
// 0 is the top of the screen, 1 where the header ends and the search row starts.
// Every surface samples the same curve, so neighbours meet in the same colour
// with the same slope and no join or band shows.
export type SkyPoint = readonly [u: number, colour: string];

const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);

/** Monotone cubic through the points, so it never overshoots a colour. */
export function skyColourAt(points: readonly SkyPoint[], u: number): string {
  const last = points.length - 1;
  if (u <= points[0]![0]) return points[0]![1];
  if (u >= points[last]![0]) return points[last]![1];
  const at = points.findIndex((point, i) => i < last && u <= points[i + 1]![0]);
  const parts = [0, 1, 2].map(c => {
    const slope = (i: number) => (channel(points[i + 1]![1], c) - channel(points[i]![1], c)) / (points[i + 1]![0] - points[i]![0]);
    const tangent = (i: number) => {
      if (i === 0) return slope(0);
      if (i === last) return 0;
      const before = slope(i - 1);
      const after = slope(i);
      return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    };
    const width = points[at + 1]![0] - points[at]![0];
    const t = (u - points[at]![0]) / width;
    const from = channel(points[at]![1], c);
    const to = channel(points[at + 1]![1], c);
    const value = (2 * t ** 3 - 3 * t ** 2 + 1) * from + (t ** 3 - 2 * t ** 2 + t) * width * tangent(at)
      + (-2 * t ** 3 + 3 * t ** 2) * to + (t ** 3 - t ** 2) * width * tangent(at + 1);
    return Math.round(Math.max(0, Math.min(255, value))).toString(16).padStart(2, '0');
  });
  return `#${parts.join('')}`.toUpperCase();
}

const STEPS = 12;
type Stops<T> = [T, T, ...T[]];

/** expo-linear-gradient props for the slice of the curve from `from` to `to`. */
export function skySlice(points: readonly SkyPoint[], from: number, to: number) {
  const locations = Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);
  return {
    colors: locations.map(at => skyColourAt(points, from + (to - from) * at)) as Stops<string>,
    locations: locations as Stops<number>,
  };
}

/** Breaks a tile title into two lines of about equal length. A single word stays as it is. */
export function twoLines(label: string): string {
  const words = label.trim().split(/\s+/);
  if (words.length < 2) return label;
  const splits = words.slice(1).map((_, index) => [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')] as const);
  const longest = ([first, second]: readonly [string, string]) => Math.max(first.length, second.length);
  return splits.reduce((best, split) => longest(split) <= longest(best) ? split : best).join('\n');
}

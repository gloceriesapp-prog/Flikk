/** Files named in `names` first, in that order; the rest keep the order picked. */
export function orderByName<T extends { name: string }>(files: T[], names: readonly string[] | undefined): T[] {
  if (!names?.length) return files;
  const wanted = names.map((name) => name.split(/[\\/]/).pop()!.toLowerCase());
  const rank = (file: T) => { const at = wanted.indexOf(file.name.toLowerCase()); return at < 0 ? wanted.length : at; };
  return [...files].sort((a, b) => rank(a) - rank(b));
}

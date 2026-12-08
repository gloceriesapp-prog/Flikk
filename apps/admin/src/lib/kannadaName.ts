// Validation for the admin's Kannada product title and search aliases.
const KANNADA = /[ಀ-೿]/;

export function parseAliases(text: string): string[] {
  return [...new Set(text.split(',').map(alias => alias.trim().toLowerCase()).filter(Boolean))];
}

export function parseKannadaInput(body: unknown): { name: string; aliases: string[]; revision: number } | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Enter a Kannada name.' };
  const { name, aliases, revision } = body as { name?: unknown; aliases?: unknown; revision?: unknown };
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean || clean.length > 200 || !KANNADA.test(clean)) return { error: 'Enter the name in Kannada script (up to 200 characters).' };
  const list = Array.isArray(aliases) ? aliases.filter((a): a is string => typeof a === 'string').map(a => a.trim().toLowerCase()).filter(Boolean) : [];
  if (list.length > 30 || list.some(a => a.length < 2 || a.length > 100)) return { error: 'Use up to 30 aliases, each 2–100 characters.' };
  if (!Number.isSafeInteger(revision) || (revision as number) < 0) return { error: 'Reload and try again.' };
  return { name: clean, aliases: [...new Set(list)], revision: revision as number };
}

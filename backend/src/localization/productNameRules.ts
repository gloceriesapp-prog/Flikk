// Pure rules for Kannada product titles (customer app: Kannada changes product
// titles only). Shared by the dictionary pass and the Claude pass so both are
// held to the same bar before anything is published.

const KANNADA = /[ಀ-೿]/;
const NUMBER = /\d+(?:\.\d+)?/g;

// Every number on the pack (500, 1.5, 2 x 100) must survive exactly, in the
// same Latin digits shoppers see on the pack: a wrong size is worse than an
// English title. One line, plausibly long, and actually in Kannada script.
export function validKannadaName(english: string, kannada: unknown): kannada is string {
  if (typeof kannada !== 'string') return false;
  const text = kannada.trim();
  if (!text || text !== kannada || /[\r\n]/.test(text) || text.length > Math.max(60, english.length * 3)) return false;
  if (!KANNADA.test(text)) return false;
  const numbers = (value: string) => (value.match(NUMBER) ?? []).sort().join(' ');
  return numbers(english) === numbers(text);
}

export type SavedKannada = { entityId: string; sourceName: string | undefined; revision: number };
export type NeedsKannada = { id: string; name: string; expectedRevision: number };

// A product needs a (new) Kannada title when it has none, or when its English
// name changed since the saved one was made. A current translation is never
// touched, whoever wrote it, so an admin's correction stays.
export function productsNeedingKannada(
  products: readonly { id: string; name: string }[],
  saved: readonly SavedKannada[],
): NeedsKannada[] {
  const byId = new Map(saved.map(row => [row.entityId, row]));
  return products.flatMap(product => {
    const row = byId.get(product.id);
    if (!product.name?.trim() || row?.sourceName === product.name) return [];
    return [{ id: product.id, name: product.name, expectedRevision: row?.revision ?? 0 }];
  });
}

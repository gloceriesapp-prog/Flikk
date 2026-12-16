/** Compare identities, not lengths: duplicates and reordered pins are not extra items. */
export function hasMoreItems(shown: readonly { id: string }[], available: readonly { id: string }[]): boolean {
  if (!shown.length) return false;
  const visible = new Set(shown.map(item => item.id));
  return available.some(item => !visible.has(item.id));
}

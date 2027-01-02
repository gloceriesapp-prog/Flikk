// The campaign cards sit straight under the category tabs, above any card row
// admin placed at the top, so the header and the front card read as one piece.
export function pinCampaigns<T extends { key: string }>(items: T[]): T[] {
  const at = items.findIndex((item) => item.key === 'welcome-gifts');
  return at > 0 ? [items[at]!, ...items.slice(0, at), ...items.slice(at + 1)] : items;
}

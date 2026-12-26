// What an edit changes about money, for the audit row. Pure.
export interface PricedPack { unitType: string; quantity: number; price: number; mrp: number | null; markup: number }

const money = (packs: PricedPack[]): PricedPack[] => packs.map(({ unitType, quantity, price, mrp, markup }) => ({ unitType, quantity, price, mrp, markup }));

// null when no price, MRP, extra, pack size or default pack (the first) changes.
export function priceChange(from: PricedPack[], to: PricedPack[]): { from: PricedPack[]; to: PricedPack[] } | null {
  const change = { from: money(from), to: money(to) };
  const shape = (packs: PricedPack[]) => JSON.stringify([packs[0], ...packs.slice(1).sort((a, b) => a.unitType.localeCompare(b.unitType) || a.quantity - b.quantity)]);
  return shape(change.from) === shape(change.to) ? null : change;
}

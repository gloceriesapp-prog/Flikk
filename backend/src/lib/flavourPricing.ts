import { AppError } from './errors.js';
export type FlavourPrices = Record<string, { price: number; original_price?: number }>;
type Pack = { unit_type?: string; quantity?: number };
const packKey = (variant?: Pack | null) => variant ? `${variant.unit_type}:${Number(variant.quantity)}` : 'base';
// product_variants.option_id: a type with its own sizes ("Steaks") is sold only
// in those rows; every other line only in the product's own rows (option_id null).
export type PackRow = { id: string; unit_type: string; quantity: number; is_default?: boolean; option_id?: string | null };
export const packsFor = <T extends { option_id?: string | null }>(packs: T[], optionId?: string | null): T[] => {
  const own = optionId ? packs.filter((pack) => pack.option_id === optionId) : [];
  return own.length ? own : packs.filter((pack) => !pack.option_id);
};
// The row a cart line buys. App builds from before types had their own sizes
// send the product's 1 kg with the type: that means the type's own 1 kg.
export function resolvePack<T extends PackRow>(packs: T[], variantId: string | null | undefined, optionId?: string | null): T | undefined {
  const sold = packsFor(packs, optionId);
  const shared = packsFor(packs);
  const picked = variantId ? packs.find((pack) => pack.id === variantId)
    : shared.find((pack) => pack.is_default) ?? (shared.length === 1 ? shared[0] : undefined);
  if (!picked || sold.includes(picked)) return picked;
  return picked.option_id ? undefined : sold.find((pack) => packKey(pack) === packKey(picked));
}
export function flavourPriceOverride(prices: FlavourPrices | null | undefined, variant?: Pack | null) {
  const value = prices?.[packKey(variant)];
  if (value && (!Number.isFinite(Number(value.price)) || Number(value.price) <= 0 || (value.original_price != null && (!Number.isFinite(Number(value.original_price)) || Number(value.original_price) < Number(value.price))))) throw new AppError(409, 'INVALID_PRICE', 'This option cannot be ordered right now.');
  return value;
}

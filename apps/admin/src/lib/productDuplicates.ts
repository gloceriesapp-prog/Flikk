// "Already listed" warnings in Approvals: what each match means. Pure, so it is
// shared by the screen and its tests. Matching itself is similar_products() in
// the database (migration 20261231100000).
export type MatchTier = 'same' | 'similar' | 'word';

export interface MatchProduct {
  id: string;
  storeId: string;
  approvalStatus?: string;
}

export interface Match<P extends MatchProduct = MatchProduct> {
  tier: MatchTier;
  product: P;
}

export interface Warning {
  text: string;
  blocked: boolean;
}

/** An approved product with the same name in the same shop: it cannot be approved. */
export const isBlocked = (product: MatchProduct, matches: Match[]) =>
  matches.some(m => m.tier === 'same' && m.product.storeId === product.storeId && m.product.approvalStatus === 'approved');

export function warningFor(product: MatchProduct, matches: Match[]): Warning | null {
  const same = matches.filter(m => m.tier === 'same');
  if (isBlocked(product, matches)) return { text: 'Already in this shop', blocked: true };
  if (same.some(m => m.product.storeId === product.storeId)) return { text: 'Listed twice in this shop', blocked: false };
  if (same.length) return { text: 'Already in another shop', blocked: false };
  if (matches.some(m => m.tier === 'similar')) return { text: 'Similar name', blocked: false };
  return null; // A shared word alone is only shown inside Compare.
}

/** Only our own storage may be copied to other listings, never a link a shop can change. */
export const isStoredPhoto = (url: string, bases: (string | undefined)[]) =>
  bases.some(base => !!base && url.startsWith(`${base.replace(/\/+$/, '')}/`));

/** Listings ticked to get the chosen photo: every same-name one, and the one it came from. */
export const defaultTargets = (matches: Match[], sourceId: string) =>
  matches.filter(m => m.tier === 'same' && m.product.id !== sourceId).map(m => m.product.id);

// Affiliate links (backend migration 20261223100000_affiliates.sql).
// Link format: https://www.gloceries.com/r/<CODE>  (QR adds ?src=qr so link
// and QR visits are counted separately). The website handles the visit.
// The rules themselves are shared with the catalogue (packages/affiliate-rules).
import { affiliateLinks as links, trimBaseUrl } from '../../../../packages/affiliate-rules';

export {
  AFFILIATE_KINDS, canonicalPhone, generateAffiliateCode, maskPhone, phoneVariants, toStats,
} from '../../../../packages/affiliate-rules';
export type { AffiliateKind, AffiliateStats } from '../../../../packages/affiliate-rules';

export const AFFILIATE_BASE_URL = trimBaseUrl(process.env.NEXT_PUBLIC_AFFILIATE_BASE_URL);

export function affiliateLinks(code: string) {
  return links(code, AFFILIATE_BASE_URL);
}

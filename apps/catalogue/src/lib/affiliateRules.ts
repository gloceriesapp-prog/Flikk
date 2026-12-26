// The catalogue's view of the shared affiliate rules (packages/affiliate-rules).
import { affiliateLinks as links, trimBaseUrl } from '../../../../packages/affiliate-rules';

export {
  AFFILIATE_CODE, AFFILIATE_KINDS, canonicalPhone, clicksByDay, deliveredByCustomer,
  generateAffiliateCode, maskPhone, phoneVariants, toStats,
} from '../../../../packages/affiliate-rules';
export type { AffiliateKind, AffiliateStats, CustomerTotals, DeliveredOrder } from '../../../../packages/affiliate-rules';

export function affiliateBaseUrl(): string {
  return trimBaseUrl(process.env.NEXT_PUBLIC_AFFILIATE_BASE_URL);
}

export function affiliateLinks(code: string, base = affiliateBaseUrl()) {
  return links(code, base);
}

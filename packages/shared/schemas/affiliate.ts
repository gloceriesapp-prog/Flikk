import { z } from 'zod';

/** GET /affiliate/:code. inviter: a shop's name, or a person's first name. */
export const affiliateSchema = z.strictObject({ active: z.boolean(), inviter: z.string().nullable(), kind: z.string().nullable() });
export type Affiliate = z.infer<typeof affiliateSchema>;

/** POST /affiliate/click (website server only) */
export const affiliateClickRequestSchema = z.object({
  code: z.string(), visitor: z.string(), source: z.enum(['qr', 'link']), platform: z.enum(['android', 'ios', 'other']),
});
export type AffiliateClickRequest = z.infer<typeof affiliateClickRequestSchema>;
export const affiliateClickSchema = z.strictObject({ counted: z.boolean() });
export type AffiliateClick = z.infer<typeof affiliateClickSchema>;

/** POST /affiliate/lead. Always ok, so it never reveals who is a customer. */
export const affiliateLeadRequestSchema = z.object({ code: z.string(), phone: z.string() });
export type AffiliateLeadRequest = z.infer<typeof affiliateLeadRequestSchema>;
export const affiliateLeadSchema = z.strictObject({ ok: z.literal(true) });
export type AffiliateLead = z.infer<typeof affiliateLeadSchema>;

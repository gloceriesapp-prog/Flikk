import { z } from 'zod';
import { rupees } from './common';

const rewardType = z.enum(['flat_off', 'free_delivery', 'gift']);

/** One step of the welcome ladder, as a customer sees it. */
export const welcomeStepSchema = z.strictObject({
  step: z.number().int().positive(),
  type: rewardType,
  /** Rupees off. Null for free delivery and for gifts (their cost is private). */
  amount: rupees.nullable(),
  giftItem: z.string().nullable(),
  minCart: rupees,
  /** Days the step stays open after it unlocks. */
  validDays: z.number().int().positive(),
  state: z.enum(['done', 'current', 'locked', 'expired']),
  unlockedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  /** An order that is still on its way is using this step. */
  reserved: z.boolean(),
});
export type WelcomeStep = z.infer<typeof welcomeStepSchema>;

const status = z.enum(['active', 'completed', 'expired', 'inactive', 'not_eligible', 'device_used']);

/** GET /checkout/welcome-offer */
export const welcomeOfferSchema = z.strictObject({
  status,
  version: z.number().int().nonnegative(),
  steps: z.array(welcomeStepSchema),
  current: welcomeStepSchema.nullable(),
  ladderExpiresAt: z.string().nullable(),
  showCompletion: z.boolean(),
});
export type WelcomeOffer = z.infer<typeof welcomeOfferSchema>;

/** `welcome` inside a quote: the step on offer and what this bill takes from it. */
export const quoteWelcomeSchema = z.strictObject({
  status,
  current: welcomeStepSchema.nullable(),
  applied: z.enum(['welcome', 'promo']).nullable(),
  saving: rupees,
  /** Items still to add before the current step applies. */
  shortfall: rupees,
});
export type QuoteWelcome = z.infer<typeof quoteWelcomeSchema>;

/** GET /checkout/welcome-delivery: what app versions from before the ladder read. */
export const retiredWelcomeSchema = z.strictObject({ status: z.literal('inactive'), remaining: z.literal(0) });
export type RetiredWelcome = z.infer<typeof retiredWelcomeSchema>;

/** The offer as admin saves it (delivery_settings.welcome_offer). */
export const welcomeOfferConfigSchema = z.strictObject({
  schema: z.literal(2),
  enabled: z.boolean(),
  slots: z.array(z.strictObject({
    step: z.number().int().positive(), type: rewardType, amount: rupees.nullable(), giftItem: z.string().nullable(),
    minCart: rupees, validDays: z.number().int().positive(),
  })),
  ladderValidDays: z.number().int().positive(),
  budget: rupees.nullable(),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  deviceRule: z.boolean(),
  failedDeliveryPolicy: z.enum(['consume', 'restore']),
  version: z.number().int().positive(),
});
export type WelcomeOfferConfig = z.infer<typeof welcomeOfferConfigSchema>;

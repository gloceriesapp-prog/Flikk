import { z } from 'zod';

const text = z.string().nullable();
/** GET /app-config/support/:app; null = hide that contact. */
export const supportContactsSchema = z.strictObject({ phone: text, email: text, whatsapp: text });
export type SupportContacts = z.infer<typeof supportContactsSchema>;

/** GET /app-config/release/:app, and `release` in GET /app-config. */
export const appReleaseSchema = z.strictObject({
  minSupportedVersion: z.string(),
  latestVersion: z.string(),
  iosStoreUrl: text,
  androidStoreUrl: text,
  forceUpdate: z.boolean(),
  maintenance: z.strictObject({ enabled: z.boolean(), message: text }),
});
export type AppRelease = z.infer<typeof appReleaseSchema>;

/** Kill switches in GET /app-config. false = switched off by the admin (or, for the two payment methods, by the server's own settings). */
export const featureFlagsSchema = z.strictObject({
  checkout: z.boolean(),
  welcomeOffer: z.boolean(),
  affiliates: z.boolean(),
  festival: z.boolean(),
  cod: z.boolean(),
  onlinePayments: z.boolean(),
});
export type FeatureFlags = z.infer<typeof featureFlagsSchema>;

/** GET /app-config */
export const appConfigSchema = z.strictObject({
  legal: z.strictObject({ termsUrl: text, privacyUrl: text, refundPolicyUrl: text }),
  support: supportContactsSchema,
  about: z.strictObject({ title: z.string(), body: z.string() }),
  /** UI strings keyed by stable ids, e.g. home.mostBought.title. */
  copy: z.record(z.string(), z.string()),
  productShadows: z.boolean(),
  flags: featureFlagsSchema,
  release: appReleaseSchema,
  faqs: z.array(z.strictObject({ id: z.string(), question: z.string(), answer: z.string() })),
});
export type AppConfig = z.infer<typeof appConfigSchema>;

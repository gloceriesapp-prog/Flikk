export interface WelcomeOfferConfig { enabled: boolean; identityMode: 'phone'; feeScope: 'delivery_only'; limit: number; minCartValue: number; maxDistanceKm: number; startsAt: string | null; endsAt: string | null; validityDays: number | null; budget: number | null; failedDeliveryPolicy: 'consume' | 'restore'; version: number }
export const DEFAULT_WELCOME_OFFER: Readonly<WelcomeOfferConfig>;
export function validateWelcomeOffer(input: unknown): WelcomeOfferConfig;

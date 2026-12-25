export type WelcomeRewardType = 'flat_off' | 'free_delivery' | 'gift';
export interface WelcomeStepConfig {
  step: number;
  type: WelcomeRewardType;
  /** flat_off: rupees off. gift: optional cost to Gloceries, counted against the budget. free_delivery: null. */
  amount: number | null;
  giftItem: string | null;
  minCart: number;
  /** Days the step stays open after it unlocks. */
  validDays: number;
}
export interface WelcomeOfferConfig {
  schema: 2;
  enabled: boolean;
  slots: readonly WelcomeStepConfig[];
  /** Days the whole ladder stays open after sign-up. */
  ladderValidDays: number;
  budget: number | null;
  startsAt: string | null;
  endsAt: string | null;
  deviceRule: boolean;
  failedDeliveryPolicy: 'consume' | 'restore';
  version: number;
}
export const DEFAULT_WELCOME_OFFER: Readonly<WelcomeOfferConfig>;
export function validateWelcomeOffer(input: unknown): WelcomeOfferConfig;
export function welcomeRewardTitle(step: Pick<WelcomeStepConfig, 'type' | 'amount' | 'giftItem'>): string;

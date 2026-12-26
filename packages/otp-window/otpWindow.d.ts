export const OTP_MAX_ATTEMPTS: number;
export const OTP_LOCKOUT_MINUTES: number;

export type PriorChallenge = { attempts: number; created_at: string } | null;

export type NextChallenge =
  | { locked: false; attempts: number; windowStart: string }
  | { locked: true; retryAfterSeconds: number };

export function nextChallenge(prior: PriorChallenge, now?: number): NextChallenge;

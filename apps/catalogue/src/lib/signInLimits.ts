// How many sign-in codes one editor email can be sent (claim_auth_budget).
export const SEND_LIMITS = [
  { window: 'minute', limit: 3 },
  { window: 'hour', limit: 10 },
  { window: 'day', limit: 20 },
] as const;

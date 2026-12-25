// Alerts on the live API: checkout failures, payment errors, 5xx spikes and
// slow responses. Uses what is already here: each alert is one logger.error
// with an OperatorAlert, which lib/logger.ts sends to Sentry, and Sentry emails
// the owner (docs/MONITORING.md). Alerts carry counts and route names only.
//
// ponytail: counts live in this process. With two API replicas each one counts
// its own half, so a problem alerts at up to twice the threshold. Move to the
// Prometheus rules in deploy/alerts.yaml if a metrics server is ever set up.
import { OperatorAlert } from '../lib/operatorAlert.js';
import { logger } from '../lib/logger.js';
import { metrics } from './metrics.js';

export interface AlertRule {
  /** The Sentry issue title. */
  title: string;
  /** Alert when this many happen... */
  count: number;
  /** ...within this many minutes. */
  minutes: number;
}
// Set for a small shop count. Raise a number if an alert turns out to be noise.
export const ALERT_RULES = {
  checkout_failures: { title: 'CheckoutFailures', count: 3, minutes: 10 },
  sign_in_failures: { title: 'SignInFailures', count: 3, minutes: 10 },
  payment_errors: { title: 'PaymentErrors', count: 3, minutes: 10 },
  payment_declines: { title: 'PaymentDeclineSpike', count: 8, minutes: 15 },
  server_errors: { title: 'ServerErrorSpike', count: 10, minutes: 5 },
  slow_requests: { title: 'SlowApi', count: 20, minutes: 5 },
} as const satisfies Record<string, AlertRule>;
export type AlertName = keyof typeof ALERT_RULES;

export const SLOW_MS = 3000;
/** One alert per rule per half hour: a long outage must not use up Sentry's monthly quota. */
export const QUIET_MS = 30 * 60_000;

export class AlertWindows {
  private hits = new Map<AlertName, number[]>();
  private quietUntil = new Map<AlertName, number>();
  constructor(private readonly raise: (name: AlertName, seen: number) => void) {}
  record(name: AlertName, now = Date.now()) {
    const rule = ALERT_RULES[name];
    const recent = (this.hits.get(name) ?? []).filter((at) => at > now - rule.minutes * 60_000);
    recent.push(now);
    // Never keep more than the rule needs, however bad the outage is.
    this.hits.set(name, recent.slice(-rule.count));
    if (recent.length < rule.count || now < (this.quietUntil.get(name) ?? 0)) return;
    this.quietUntil.set(name, now + QUIET_MS);
    this.raise(name, recent.length);
  }
}

const windows = new AlertWindows((name, seen) => {
  const rule = ALERT_RULES[name];
  metrics.increment('flikk_operator_alerts_total', { alert: name });
  const err = new OperatorAlert(`${rule.title}: ${seen} in ${rule.minutes} minutes`);
  err.name = rule.title; // its own Sentry issue; the message text is withheld there
  logger.error({ err, alert: name, seen, minutes: rule.minutes }, `ALERT ${rule.title}`);
});
export const recordAlertEvent = (name: AlertName) => windows.record(name);

const CHECKOUT = /^\/(checkout|orders|trips)(\/|$)/;
// Login codes (SMS provider) and session refresh (Supabase).
const SIGN_IN = /^\/auth(\/|$)/;
const PAYMENT = /^\/payments(\/|$)/;

/** Which rules one finished request counts towards. */
export function classifyRequest(request: { method: string; route: string; status: number; ms: number; stream: boolean }): AlertName[] {
  const names: AlertName[] = [];
  if (request.status >= 500) {
    names.push('server_errors');
    if (PAYMENT.test(request.route)) names.push('payment_errors');
    else if (request.method === 'POST' && CHECKOUT.test(request.route)) names.push('checkout_failures');
    else if (SIGN_IN.test(request.route)) names.push('sign_in_failures');
  }
  // Live-update streams stay open on purpose.
  if (!request.stream && request.ms >= SLOW_MS) names.push('slow_requests');
  return names;
}

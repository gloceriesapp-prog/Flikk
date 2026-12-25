// track() for the customer funnel. Names and props are fixed in
// packages/shared/analytics: no personal data, ever. This file only collects
// events in memory, so any store or screen can import it safely; send.ts posts
// them. Best effort: a lost event is fine, a slow or broken app is not.
import { cleanProps, type ClientEventName, type EventProps, type PaymentKind } from '../../../../packages/shared/analytics/index.js';

export interface QueuedEvent { name: ClientEventName; at: string; props: Record<string, string | number> }
export const BATCH_SIZE = 50; // backend MAX_EVENTS_PER_BATCH
const MAX_QUEUED = 200;

let queue: QueuedEvent[] = [];

export function track<N extends ClientEventName>(name: N, ...[props]: EventProps[N] extends Record<string, never> ? [] : [EventProps[N]]): void {
  queue.push({ name, at: new Date().toISOString(), props: cleanProps(name, props) });
  if (queue.length > MAX_QUEUED) queue = queue.slice(-MAX_QUEUED);
}
export function takeBatch(): QueuedEvent[] {
  return queue.splice(0, BATCH_SIZE);
}
/** A batch that never reached the server goes back in front. */
export function putBack(batch: QueuedEvent[]) {
  queue = [...batch, ...queue].slice(-MAX_QUEUED);
}

export const paymentKind = (method: string | null): PaymentKind => (method === 'cod' ? 'cod' : 'online');

/** Why a payment or order did not go through: the API's error code, never its message. */
export function failureReason(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[A-Z][A-Z_]{0,39}$/.test(code) ? code.toLowerCase() : 'not_confirmed';
}

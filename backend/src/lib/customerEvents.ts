// Turns a POST /events body into customer_events rows. Names and props are
// limited by packages/shared/analytics; anything else is dropped, not refused,
// so an older app sending a retired event never loses its whole batch.
import { CLIENT_EVENT_NAMES, cleanProps, type ClientEventName } from '../../../packages/shared/analytics/index.js';

export const MAX_EVENTS_PER_BATCH = 50;
export const KEEP_DAYS = 180;
const MAX_PAST_MS = 7 * 86_400_000;
const MAX_FUTURE_MS = 5 * 60_000;
const NAMES = new Set<string>(CLIENT_EVENT_NAMES);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface CustomerEventRow {
  name: ClientEventName;
  session_id: string | null;
  props: Record<string, string | number>;
  occurred_at: string;
  app_version: string | null;
  platform: 'ios' | 'android' | null;
}

// The phone's clock is used only when it is believable.
function occurredAt(raw: unknown, now: number): string {
  const at = typeof raw === 'string' ? Date.parse(raw) : NaN;
  return new Date(at >= now - MAX_PAST_MS && at <= now + MAX_FUTURE_MS ? at : now).toISOString();
}

export function parseCustomerEvents(body: unknown, now = Date.now()): CustomerEventRow[] {
  const b = (body ?? {}) as Record<string, unknown>;
  if (!Array.isArray(b.events)) return [];
  const shared = {
    session_id: typeof b.session_id === 'string' && UUID.test(b.session_id) ? b.session_id : null,
    app_version: typeof b.app_version === 'string' && /^\d{1,4}(\.\d{1,4}){0,3}$/.test(b.app_version) ? b.app_version : null,
    platform: b.platform === 'ios' || b.platform === 'android' ? b.platform : null,
  } as const;
  return b.events.slice(0, MAX_EVENTS_PER_BATCH).flatMap((raw) => {
    const event = (raw ?? {}) as Record<string, unknown>;
    if (typeof event.name !== 'string' || !NAMES.has(event.name)) return [];
    const name = event.name as ClientEventName;
    return [{ ...shared, name, props: cleanProps(name, event.props), occurred_at: occurredAt(event.at, now) }];
  });
}

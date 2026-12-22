// Sends a push notification via Expo's push API — no expo-server-sdk
// dependency needed, it's a plain HTTPS POST. Used by admin's approval
// flow (apps/admin/src/app/api/approvals/*) to tell a store owner/rider
// the instant they're approved, on top of the partner app's own in-app
// polling (WaitingApprovalScreen) — a closed app still gets the OS-level
// notification, polling only covers "app currently open."
//
// Failure here is never fatal to the approval itself — a store owner who
// didn't get the push still sees the unlock next time WaitingApprovalScreen
// polls (worst case ~10s later), so a bad/expired token or Expo being down
// shouldn't roll back or block the actual is_approved write.

// Optional delivery hints. `channelId` must name an Android channel the
// receiving app created (partner creates 'orders' — registerPushToken.ts);
// `priority: 'high'` wakes a dozing Android phone instead of batching the
// push until the next maintenance window. `data` reaches the app on tap.
import { logger } from './logger.js';
import { metrics } from '../observability/metrics.js';

export type PushOptions = {
  channelId?: string;
  priority?: 'default' | 'normal' | 'high';
  data?: Record<string, unknown>;
};

// Store-owner order pushes: a shop owner with the phone in a pocket must
// hear these, so they go out high priority on the partner app's loud channel.
export const ORDER_PUSH: PushOptions = { channelId: 'orders', priority: 'high' };

// Rider offer/assignment pushes: same reasoning for a rider on a scooter. They
// use the rider app's loud 'offers' channel (apps/rider registerPushToken.ts).
// `data.type` tells the app what a tap should open (dispatch_offer → the Home
// offer list, assignment → that order).
export function riderOfferPush(orderId: string): PushOptions {
  return { channelId: 'offers', priority: 'high', data: { type: 'dispatch_offer', orderId } };
}
export function riderAssignmentPush(orderId: string | null): PushOptions {
  return { channelId: 'offers', priority: 'high', data: { type: 'assignment', orderId } };
}

type PushMessage = { to: string; title: string; body: string } & PushOptions;
type PushTicket = { status?: string; details?: { error?: string } };

export async function sendPushNotification(
  expoPushToken: string | null | undefined,
  title: string,
  body: string,
  options: PushOptions = {},
): Promise<void> {
  if (!expoPushToken) return;
  await sendPushNotifications([{ to: expoPushToken, title, body, ...options }]);
}

// Batched variant — Expo's /push/send accepts an array of up to 100
// messages per request, so a dispatch broadcast to N nearby riders is one
// (or ceil(N/100)) HTTPS call, not N. Same best-effort contract: a failed
// batch never throws, so one bad request can't block dispatch or the rest
// of the batches.
//
// Tickets come back in request order. A DeviceNotRegistered ticket means the
// app was uninstalled or the token rotated — that token is cleared from
// users so later pushes stop going to a dead device. Receipt polling (the
// slower, second-stage check) is only done by the customer outbox worker.
export async function sendPushNotifications(messages: PushMessage[]): Promise<void> {
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100).map((m) => ({ sound: 'default' as const, ...m }));
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(batch),
        // Rider dispatch awaits this; a hung Expo endpoint must not stall it.
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error(`Expo push HTTP ${response.status}`);
      const tickets = await readTickets(response);
      reportTicketErrors(tickets);
      await clearDeadTokens(batch, tickets);
    } catch (err) {
      // Best-effort — one failed batch never throws, but it is counted and logged.
      metrics.increment('flikk_staff_push_errors_total', { error: 'request_failed' }, batch.length);
      logger.warn({ err, messages: batch.length }, 'Staff/rider push batch failed');
    }
  }
}

async function readTickets(response: Response | undefined): Promise<PushTicket[]> {
  if (!response || typeof response.json !== 'function') return [];
  try {
    const body = (await response.json()) as { data?: unknown };
    return Array.isArray(body?.data) ? (body.data as PushTicket[]) : [];
  } catch {
    return [];
  }
}

// Every rejected ticket is counted by Expo's error code (InvalidCredentials
// means the app's FCM/APNs key is missing in EAS; MessageRateExceeded,
// MessageTooBig, DeviceNotRegistered...). Never logs a token.
export function ticketErrors(tickets: PushTicket[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const ticket of tickets)
    if (ticket?.status === 'error') {
      const code = ticket.details?.error ?? 'Unknown';
      counts[code] = (counts[code] ?? 0) + 1;
    }
  return counts;
}

function reportTicketErrors(tickets: PushTicket[]) {
  const counts = ticketErrors(tickets);
  for (const [error, count] of Object.entries(counts)) metrics.increment('flikk_staff_push_errors_total', { error }, count);
  if (Object.keys(counts).length) logger.warn({ errors: counts }, 'Staff/rider push rejected by Expo');
}

export function deadTokens(batch: { to: string }[], tickets: PushTicket[]): string[] {
  return batch
    .filter((_, index) => tickets[index]?.status === 'error' && tickets[index]?.details?.error === 'DeviceNotRegistered')
    .map((message) => message.to);
}

async function clearDeadTokens(batch: { to: string }[], tickets: PushTicket[]): Promise<void> {
  const tokens = deadTokens(batch, tickets);
  if (tokens.length === 0) return;
  try {
    const { supabase } = await import('../db/supabase.js');
    await supabase.from('users').update({ expo_push_token: null }).in('expo_push_token', tokens);
  } catch (err) {
    console.warn('clearing unregistered push tokens failed (non-fatal):', err);
  }
}

// PostgREST returns a many-to-one embed (stores.owner_user_id -> users) as a
// single object, while the untyped client's inferred type is an array. Reading
// `[0]` off the real object yielded undefined, so store owners never got the
// "New order" / "earned" pushes. Accept either shape.
export function embeddedPushToken(users: unknown): string | null {
  const row = Array.isArray(users) ? users[0] : users;
  const token = (row as { expo_push_token?: unknown } | null | undefined)?.expo_push_token;
  return typeof token === 'string' && token.length > 0 ? token : null;
}

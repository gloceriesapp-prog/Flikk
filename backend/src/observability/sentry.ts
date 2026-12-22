// Backend error reporting to Sentry (API and worker). Off unless SENTRY_DSN is
// set, so local runs and tests never send anything.
//
// Errors arrive two ways: uncaught exceptions/unhandled rejections (Sentry's
// default integrations), and every logger.error/fatal that carries an `err`
// (lib/logger.ts hook) — that one place covers 500s from errorHandler and
// failed worker jobs alike. No request bodies, headers, users or IPs are sent,
// and phone numbers/emails are masked out of messages, same rule as the logs.
import * as Sentry from '@sentry/node';

let enabled = false;

const PHONE = /\+?\d[\d\s-]{8,}\d/g;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.-]+/g;
const SECRET = /\b(?:(?:Bearer|Basic)\s+[A-Za-z0-9._~+/-]+|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|(?:AKIA|ASIA)[A-Z0-9]{16}|(?:ghp_|github_pat_|sb_secret_)[A-Za-z0-9_]+)\b/gi;
const NAMED_SECRET = /((?:password|secret|token|api[_-]?key|authorization|cvv|card[_-]?number|vpa|upi[_-]?id)\s*[=:]\s*)(?:["'][^"']*["']|[^\s,;}]+)/gi;
export const scrub = (text: string) => text.replace(SECRET, '[credential]').replace(NAMED_SECRET, '$1[redacted]').replace(EMAIL, '[email]').replace(PHONE, '[number]');

export function initSentry(role: 'api' | 'worker') {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || enabled) return;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
    release: process.env.RELEASE_SHA,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    initialScope: { tags: { role } },
    beforeSend(event) {
      delete event.request;
      delete event.user;
      delete event.server_name;
      // Provider SDKs may attach credentials/payment/contact data anywhere in
      // breadcrumbs, contexts or extras. Send an allowlisted error envelope.
      delete event.breadcrumbs;
      delete event.extra;
      delete event.contexts;
      event.tags = { role };
      for (const ex of event.exception?.values ?? []) {
        for (const frame of ex.stacktrace?.frames ?? []) {
          delete frame.vars;
          if (frame.filename) frame.filename = frame.filename.split('?')[0];
          if (frame.abs_path) frame.abs_path = frame.abs_path.split('?')[0];
        }
      }
      if (event.message) event.message = 'Server operation failed; diagnostic details withheld.';
      for (const ex of event.exception?.values ?? []) {
        if (ex.value) ex.value = 'Error details withheld. Use the server diagnostic code.';
        if (ex.mechanism) delete ex.mechanism.data;
      }
      // Return an explicit envelope: future SDK fields (such as logentry,
      // attachments or arbitrary fingerprint values) must not leak by default.
      return {
        type: event.type,
        event_id: event.event_id,
        timestamp: event.timestamp,
        platform: event.platform,
        level: event.level,
        release: process.env.RELEASE_SHA,
        environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
        tags: { role },
        message: event.message,
        exception: event.exception ? { values: event.exception.values?.map(ex => ({
          type: ex.type ? scrub(ex.type).slice(0, 100) : 'Error',
          value: ex.value,
          stacktrace: ex.stacktrace ? { frames: ex.stacktrace.frames?.map(frame => ({
            filename: frame.filename, abs_path: frame.abs_path,
            function: frame.function, module: frame.module,
            lineno: frame.lineno, colno: frame.colno, in_app: frame.in_app,
          })) } : undefined,
        })) } : undefined,
      };
    },
  });
  enabled = true;
}

/** Called by the logger for error/fatal lines that carry an error. */
export function reportError(err: unknown, message?: string) {
  if (!enabled) return;
  Sentry.captureException(err, message ? { extra: { log: scrub(message) } } : undefined);
}

export async function flushSentry() {
  if (enabled) await Sentry.flush(2000);
}

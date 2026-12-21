// Luhn checksum over a digit string (card numbers pass it; most other ids don't).
export function passesLuhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return digits.length > 0 && sum % 10 === 0;
}

// A 12–19 digit run (spaces or dashes allowed between digits) that passes Luhn
// looks like a card number: never send it anywhere, whatever field it is in.
export function scrubCardNumbers(value: string): string {
  return value.replace(/\d(?:[ -]?\d){11,18}/g, (run) => (passesLuhn(run.replace(/\D/g, '')) ? '[card]' : run));
}

// Avoid transmitting card numbers, phone numbers, emails, bearer credentials or
// query strings from error messages. Request bodies, user identities and
// breadcrumbs are dropped.
export function sanitizeErrorText(value: string): string {
  return scrubCardNumbers(value).replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[token]')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\+?\d[\d ()-]{8,}\d/g, '[phone]')
    .replace(/(https?:\/\/[^\s?]+)\?[^\s]+/g, '$1?[redacted]');
}


interface TelemetryEvent {
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  breadcrumbs?: unknown;
  message?: string;
  transaction?: string;
  exception?: { values?: { value?: string }[] };
  spans?: { description?: string; data?: unknown }[];
  contexts?: { trace?: { data?: unknown }; [key: string]: unknown };
}

// Both error and transaction hooks must run this filter. Network spans can
// otherwise carry delivery coordinates in URLs even with sendDefaultPii=false.
// Keep timings/status/trace IDs, but discard arbitrary network/span attributes.
export function sanitizeTelemetryEvent<T extends TelemetryEvent>(event: T): T {
  // An explicit non-user IP prevents Sentry's default server-side IP inference.
  // Never retain a customer identity previously attached by another integration.
  event.user = { ip_address: '0.0.0.0' };
  delete event.request;
  delete event.extra;
  delete event.breadcrumbs;
  if (event.message) event.message = sanitizeErrorText(event.message);
  if (event.transaction) event.transaction = sanitizeErrorText(event.transaction);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = sanitizeErrorText(exception.value);
  }
  for (const span of event.spans ?? []) {
    delete span.description;
    delete span.data;
  }
  if (event.contexts?.trace) delete event.contexts.trace.data;
  return event;
}

// Wrong-guess budget for an emailed sign-in code, counted across resends.
// Used by apps/admin and apps/catalogue.
//
// A new code used to reset `attempts` to 0, so anyone could keep guessing
// (5 guesses per code, 3 codes a minute). Wrong guesses now add up over a
// rolling window that starts with the first code, and once the budget is spent
// no new code is sent until the window ends. A correct code deletes the
// challenge row, which starts a fresh window.

export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCKOUT_MINUTES = 60;

export function nextChallenge(prior, now = Date.now()) {
  const windowMs = OTP_LOCKOUT_MINUTES * 60_000;
  const started = prior ? Date.parse(prior.created_at) : NaN;
  const inWindow = prior !== null && Number.isFinite(started) && started <= now && now - started < windowMs;
  if (!inWindow) return { locked: false, attempts: 0, windowStart: new Date(now).toISOString() };
  if (prior.attempts >= OTP_MAX_ATTEMPTS) {
    return { locked: true, retryAfterSeconds: Math.max(1, Math.ceil((started + windowMs - now) / 1000)) };
  }
  return { locked: false, attempts: prior.attempts, windowStart: prior.created_at };
}

// Wrong-guess budget for the admin sign-in code, counted across resends.
//
// Before: every new code reset `attempts` to 0, and the login page sent a new
// code on every visit, so anyone could keep guessing (5 guesses per code,
// 3 codes a minute). Now the wrong guesses add up over a rolling window that
// starts with the first code, and once the budget is spent no new code is
// sent until the window ends. A correct code deletes the challenge row, which
// starts a fresh window.
//
// Pure (no I/O) so it can be unit-tested; adminOtp.ts applies it.

export const OTP_MAX_ATTEMPTS = 5;
export const OTP_LOCKOUT_MINUTES = 60;

export type PriorChallenge = { attempts: number; created_at: string } | null;

export type NextChallenge =
  | { locked: false; attempts: number; windowStart: string }
  | { locked: true; retryAfterSeconds: number };

export function nextChallenge(prior: PriorChallenge, now = Date.now()): NextChallenge {
  const windowMs = OTP_LOCKOUT_MINUTES * 60_000;
  const started = prior ? Date.parse(prior.created_at) : NaN;
  const inWindow = prior !== null && Number.isFinite(started) && started <= now && now - started < windowMs;
  if (!inWindow) return { locked: false, attempts: 0, windowStart: new Date(now).toISOString() };
  if (prior.attempts >= OTP_MAX_ATTEMPTS) {
    return { locked: true, retryAfterSeconds: Math.max(1, Math.ceil((started + windowMs - now) / 1000)) };
  }
  return { locked: false, attempts: prior.attempts, windowStart: prior.created_at };
}

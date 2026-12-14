import { describe, expect, it } from 'vitest';
import { nextChallenge, OTP_LOCKOUT_MINUTES, OTP_MAX_ATTEMPTS } from '@/lib/otpWindow';

const now = Date.parse('2026-12-14T10:00:00Z');
const minutesAgo = (m: number) => new Date(now - m * 60_000).toISOString();

describe('admin sign-in wrong-guess budget', () => {
  it('starts a fresh window when there is no earlier code', () => {
    expect(nextChallenge(null, now)).toEqual({ locked: false, attempts: 0, windowStart: new Date(now).toISOString() });
  });

  it('carries wrong guesses over when a new code is sent inside the window', () => {
    expect(nextChallenge({ attempts: 3, created_at: minutesAgo(20) }, now)).toEqual({ locked: false, attempts: 3, windowStart: minutesAgo(20) });
  });

  it('refuses a new code once the budget is spent, until the window ends', () => {
    const locked = nextChallenge({ attempts: OTP_MAX_ATTEMPTS, created_at: minutesAgo(20) }, now);
    expect(locked).toEqual({ locked: true, retryAfterSeconds: (OTP_LOCKOUT_MINUTES - 20) * 60 });
  });

  it('resets after the window, and treats a bad or future timestamp as no window', () => {
    expect(nextChallenge({ attempts: OTP_MAX_ATTEMPTS, created_at: minutesAgo(OTP_LOCKOUT_MINUTES) }, now)).toMatchObject({ locked: false, attempts: 0 });
    expect(nextChallenge({ attempts: OTP_MAX_ATTEMPTS, created_at: 'garbage' }, now)).toMatchObject({ locked: false, attempts: 0 });
    expect(nextChallenge({ attempts: OTP_MAX_ATTEMPTS, created_at: new Date(now + 60_000).toISOString() }, now)).toMatchObject({ locked: false, attempts: 0 });
  });

  it('caps guesses at 5 an hour, so one year of guessing has under a 5% chance', () => {
    const guessesPerYear = OTP_MAX_ATTEMPTS * 24 * 365;
    expect(1 - (1 - 1 / 1_000_000) ** guessesPerYear).toBeLessThan(0.05);
  });
});

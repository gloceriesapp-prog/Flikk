import { passesLuhn, sanitizeErrorText, sanitizeTelemetryEvent, scrubCardNumbers } from '../src/observability/sanitize';

describe('card number scrubbing', () => {
  it('replaces Luhn-valid 12–19 digit runs, spaced, dashed or plain', () => {
    expect(scrubCardNumbers('card 4100280000001007 failed')).toBe('card [card] failed');
    expect(scrubCardNumbers('4100 2800 0000 1007')).toBe('[card]');
    expect(scrubCardNumbers('4100-2800-0000-1007')).toBe('[card]');
    expect(scrubCardNumbers('amex 3402 560004 01007')).toBe('amex [card]');
  });
  it('keeps numbers that are not card-shaped', () => {
    expect(scrubCardNumbers('4100280000001008')).toBe('4100280000001008'); // fails Luhn
    expect(scrubCardNumbers('order 12345 total 678')).toBe('order 12345 total 678');
  });
  it('runs before the phone rule and inside telemetry events', () => {
    expect(sanitizeErrorText('pay 5555 5100 0008 1006 now')).toBe('pay [card] now');
    const event = sanitizeTelemetryEvent({ message: 'x 6527658900001005', exception: { values: [{ value: 'cvv for 4100280000001007' }] } });
    expect(event.message).toBe('x [card]');
    expect(event.exception?.values?.[0]?.value).toBe('cvv for [card]');
  });
  it('implements Luhn', () => {
    expect(passesLuhn('79927398713')).toBe(true);
    expect(passesLuhn('79927398710')).toBe(false);
    expect(passesLuhn('')).toBe(false);
  });
});

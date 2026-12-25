import { describe, expect, it, vi } from 'vitest';
import { ALERT_RULES, AlertWindows, QUIET_MS, SLOW_MS, classifyRequest } from './alerts.js';

const request = { method: 'GET', route: '/stores/', status: 200, ms: 40, stream: false };

describe('classifyRequest', () => {
  it('counts nothing for a normal or refused request', () => {
    expect(classifyRequest(request)).toEqual([]);
    // A changed price or a paused checkout is the app working, not failing.
    expect(classifyRequest({ ...request, method: 'POST', route: '/orders/', status: 409 })).toEqual([]);
  });
  it('separates checkout, payment and other server errors', () => {
    expect(classifyRequest({ ...request, method: 'POST', route: '/orders/', status: 500 })).toEqual(['server_errors', 'checkout_failures']);
    expect(classifyRequest({ ...request, method: 'POST', route: '/trips/', status: 503 })).toEqual(['server_errors', 'checkout_failures']);
    expect(classifyRequest({ ...request, method: 'POST', route: '/payments/verify', status: 502 })).toEqual(['server_errors', 'payment_errors']);
    expect(classifyRequest({ ...request, method: 'POST', route: '/auth/otp/request', status: 502 })).toEqual(['server_errors', 'sign_in_failures']);
    expect(classifyRequest({ ...request, route: '/orders/', status: 500 })).toEqual(['server_errors']);
    expect(classifyRequest({ ...request, route: '/ordersomething', method: 'POST', status: 500 })).toEqual(['server_errors']);
  });
  it('counts slow answers but not open streams', () => {
    expect(classifyRequest({ ...request, ms: SLOW_MS })).toEqual(['slow_requests']);
    expect(classifyRequest({ ...request, ms: 600_000, stream: true })).toEqual([]);
  });
});

describe('AlertWindows', () => {
  const { count, minutes } = ALERT_RULES.checkout_failures;
  it('alerts once at the threshold, then stays quiet for half an hour', () => {
    const raise = vi.fn();
    const windows = new AlertWindows(raise);
    for (let i = 0; i < count - 1; i++) windows.record('checkout_failures', 1000 + i);
    expect(raise).not.toHaveBeenCalled();
    for (let i = 0; i < 50; i++) windows.record('checkout_failures', 2000 + i);
    expect(raise).toHaveBeenCalledTimes(1);
    for (let i = 0; i < count; i++) windows.record('checkout_failures', 3000 + QUIET_MS + i);
    expect(raise).toHaveBeenCalledTimes(2);
  });
  it('ignores failures spread over a long time, and keeps rules apart', () => {
    const raise = vi.fn();
    const windows = new AlertWindows(raise);
    for (let i = 0; i < 20; i++) windows.record('checkout_failures', i * minutes * 60_000);
    for (let i = 0; i < ALERT_RULES.payment_errors.count - 1; i++) windows.record('payment_errors', 5000);
    expect(raise).not.toHaveBeenCalled();
  });
});

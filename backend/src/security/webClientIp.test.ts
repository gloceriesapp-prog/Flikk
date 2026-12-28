import { describe, expect, it } from 'vitest';
import type { Request } from 'express';
import { webClientIp } from './webClientIp.js';

const secret = 's'.repeat(32);
function seen(headers: Record<string, string>, configured = secret): string {
  const req = { ip: '10.0.0.1', get: (name: string) => headers[name] } as unknown as Request;
  webClientIp(configured)(req, {} as never, () => {});
  return req.ip!;
}

describe('webClientIp', () => {
  it('uses the visitor address the website vouches for', () => {
    expect(seen({ 'x-web-proxy-secret': secret, 'x-web-client-ip': '203.0.113.7' })).toBe('203.0.113.7');
  });
  it('ignores the header without the right secret', () => {
    expect(seen({ 'x-web-client-ip': '203.0.113.7' })).toBe('10.0.0.1');
    expect(seen({ 'x-web-proxy-secret': 'x'.repeat(32), 'x-web-client-ip': '203.0.113.7' })).toBe('10.0.0.1');
  });
  it('is off when the secret is unset or too short', () => {
    expect(seen({ 'x-web-proxy-secret': '', 'x-web-client-ip': '203.0.113.7' }, '')).toBe('10.0.0.1');
    expect(seen({ 'x-web-proxy-secret': 'short', 'x-web-client-ip': '203.0.113.7' }, 'short')).toBe('10.0.0.1');
  });
  it('rejects anything that is not an IP address', () => {
    expect(seen({ 'x-web-proxy-secret': secret, 'x-web-client-ip': 'not-an-ip' })).toBe('10.0.0.1');
  });
});

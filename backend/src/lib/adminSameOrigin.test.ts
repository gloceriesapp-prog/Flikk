import { expect, it } from 'vitest';
import { isSameOrigin } from '../../../apps/admin/src/lib/sameOrigin';

// `next start -H 127.0.0.1` still names itself localhost in request.url.
const request = (headers: Record<string, string>) =>
  new Request('http://localhost:3002/api/home-content/snacks', { method: 'PUT', headers });

it('allows the admin on whatever address it is opened', () => {
  expect(isSameOrigin(request({ origin: 'http://127.0.0.1:3002', host: '127.0.0.1:3002' }))).toBe(true);
  expect(isSameOrigin(request({ origin: 'https://admin.example.test', host: 'admin.example.test' }))).toBe(true);
  expect(isSameOrigin(request({}))).toBe(true);
});

it('refuses another website', () => {
  expect(isSameOrigin(request({ origin: 'https://evil.example.test', host: '127.0.0.1:3002' }))).toBe(false);
  expect(isSameOrigin(request({ origin: 'http://127.0.0.1:4000', host: '127.0.0.1:3002' }))).toBe(false);
  expect(isSameOrigin(request({ origin: 'null', host: '127.0.0.1:3002' }))).toBe(false);
});

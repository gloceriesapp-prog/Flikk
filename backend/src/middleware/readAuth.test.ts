import { beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ authenticate: vi.fn() }));
vi.mock('../auth/authenticate.js', () => ({ authenticate: mocks.authenticate }));
vi.mock('../security/admission.js', () => ({ accountAdmission: () => 0 }));
import { requireAuth, requireReadAuth, type AuthedRequest } from './auth.js';

const user = { id: 'u1', role: 'customer' as const, isApproved: true };
const post = () => ({ method: 'POST', headers: { authorization: 'Bearer token' } }) as unknown as AuthedRequest;
beforeEach(() => { mocks.authenticate.mockReset(); mocks.authenticate.mockResolvedValue(user); });

it('re-checks the session with Supabase Auth on a normal POST', async () => {
  const next = vi.fn();
  await requireAuth(post(), {} as never, next);
  expect(mocks.authenticate).toHaveBeenCalledWith('token', true);
  expect(next).toHaveBeenCalledWith();
});

it('uses the cached session for a read-only POST such as a cart price check', async () => {
  const next = vi.fn(); const req = post();
  await requireReadAuth(req, {} as never, next);
  expect(mocks.authenticate).toHaveBeenCalledWith('token', false);
  expect(req.user).toEqual(user);
  expect(next).toHaveBeenCalledWith();
});

it('still rejects a read-only request with no session token', async () => {
  const next = vi.fn();
  await requireReadAuth({ method: 'POST', headers: {} } as unknown as AuthedRequest, {} as never, next);
  expect(next.mock.calls[0]?.[0]).toMatchObject({ status: 401 });
  expect(mocks.authenticate).not.toHaveBeenCalled();
});

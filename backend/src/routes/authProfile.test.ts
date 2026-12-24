import { beforeEach, expect, it, vi } from 'vitest';
import type { Request, RequestHandler, Response } from 'express';

const db = vi.hoisted(() => ({ update: vi.fn(), eq: vi.fn(), result: { name: 'New name', email: null, birthday: null, gender: null } as Record<string, unknown> }));
vi.mock('../db/supabase.js', () => ({
  supabaseAuth: { auth: {} },
  supabase: {
    from: () => ({
      update: (patch: unknown) => {
        db.update(patch);
        return {
          eq: (...args: unknown[]) => {
            db.eq(...args);
            return { select: () => ({ single: async () => ({ data: db.result, error: null }) }) };
          },
        };
      },
    }),
  },
}));
vi.mock('../auth/loginOtp.js', () => ({ CODE_TTL_MINUTES: 10 }));
import { authRouter } from './auth.js';

async function patch(body: unknown) {
  const route = authRouter.stack.find(l => l.route?.path === '/me' && (l.route as unknown as { methods: { patch?: boolean } }).methods.patch)!;
  const handler = route.route!.stack.at(-1)!.handle as RequestHandler;
  const res = { json: vi.fn() } as unknown as Response;
  const next = vi.fn();
  await handler({ user: { id: 'customer-1' }, body } as unknown as Request, res, next);
  return { res, error: next.mock.calls[0]?.[0] as { code?: string } | undefined };
}

beforeEach(() => {
  vi.clearAllMocks();
  db.result = { name: 'New name', email: 'asha@example.com', birthday: '2000-01-15', gender: 'Female' };
});

it('updates allowed profile fields for the signed-in user', async () => {
  const { res, error } = await patch({ name: ' New name ', email: ' Asha@Example.com ', birthday: '2000-01-15', gender: 'Female' });
  expect(error).toBeUndefined();
  expect(db.update).toHaveBeenCalledWith({
    name: 'New name',
    email: 'asha@example.com',
    birthday: '2000-01-15',
    gender: 'Female',
  });
  expect(db.eq).toHaveBeenCalledWith('id', 'customer-1');
  expect(res.json).toHaveBeenCalledWith(db.result);
});

it('allows clearing optional fields with empty string or null', async () => {
  db.result = { name: 'Asha', email: null, birthday: null, gender: null };
  const { error } = await patch({ email: '', birthday: null, gender: ' ' });
  expect(error).toBeUndefined();
  expect(db.update).toHaveBeenCalledWith({ email: null, birthday: null, gender: null });
});

it('rejects disallowed or empty profile payloads before any database write', async () => {
  for (const body of [{ phone: '123' }, { role: 'admin' }, { is_approved: true }, {}, null, []]) {
    expect((await patch(body)).error?.code).toBe('INVALID_PROFILE_FIELDS');
  }
  expect(db.update).not.toHaveBeenCalled();
});

it('rejects invalid name, email, birthday, and gender values', async () => {
  expect((await patch({ name: ' ' })).error?.code).toBe('INVALID_NAME');
  expect((await patch({ name: 'a'.repeat(101) })).error?.code).toBe('INVALID_NAME');
  expect((await patch({ email: 'not-an-email' })).error?.code).toBe('INVALID_EMAIL');
  expect((await patch({ birthday: '2000-02-31' })).error?.code).toBe('INVALID_BIRTHDAY');
  expect((await patch({ birthday: '2099-01-01' })).error?.code).toBe('INVALID_BIRTHDAY');
  expect((await patch({ gender: 'Unknown' })).error?.code).toBe('INVALID_GENDER');
  expect(db.update).not.toHaveBeenCalled();
});

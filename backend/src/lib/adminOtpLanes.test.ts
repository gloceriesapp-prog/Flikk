import { beforeEach, describe, expect, it, vi } from 'vitest';

// The admin sign-in routes over an in-memory database: a stranger spending the
// public budget must not lock out a browser that has signed in before.
type Row = { code_hash: string; expires_at: string; attempts: number; created_at: string };
const state = vi.hoisted(() => ({
  tables: {} as Record<string, Row | undefined>,
  sends: {} as Record<string, number>,
  codes: [] as string[],
  trustedMissing: false,
  afterRead: undefined as undefined | (() => void),
}));

vi.mock('@/lib/supabase/admin', () => {
  const missing = (table: string) => state.trustedMissing && table.includes('trusted');
  const from = (table: string) => ({
    select: () => ({
      eq: () => ({ maybeSingle: async () => {
        if (missing(table)) return { data: null, error: { code: 'PGRST205' } };
        const data = state.tables[table] ? { ...state.tables[table] } : null;
        state.afterRead?.();
        return { data, error: null };
      } }),
      limit: async () => (missing(table) ? { data: null, error: { code: 'PGRST205' } } : { data: [], error: null }),
    }),
    upsert: async (row: Row) => { state.tables[table] = { ...row }; return { error: null }; },
    update: (patch: Partial<Row>) => ({ eq: async () => { Object.assign(state.tables[table]!, patch); return { error: null }; } }),
    delete: () => ({ eq: async () => { delete state.tables[table]; return { error: null }; } }),
  });
  const rpc = async (name: string, args: { p_max?: number; p_buckets?: { key: string; limit: number }[] }) => {
    if (name === 'claim_auth_budget') {
      let wait = 0;
      for (const { key, limit } of args.p_buckets!) {
        state.sends[key] = (state.sends[key] ?? 0) + 1;
        if (state.sends[key] > limit) wait = 60;
      }
      return { data: wait, error: null, status: 200 };
    }
    const row = state.tables[name === 'claim_admin_otp_trusted_attempt' ? 'admin_otp_trusted_challenges' : 'admin_otp_challenges'];
    if (!row || row.attempts >= args.p_max!) return { data: [], error: null };
    row.attempts += 1;
    return { data: [row], error: null };
  };
  return { supabaseAdmin: { from, rpc } };
});
vi.mock('@/lib/adminMail', () => ({
  sendAdminMail: async (m: { subject: string }) => { state.codes.push(m.subject.slice(0, 6)); },
}));

import { POST as send } from '../../../apps/admin/src/app/api/auth/otp/send/route';
import { POST as verify } from '../../../apps/admin/src/app/api/auth/otp/verify/route';

const request = (cookie?: string, code?: string) => new Request('http://admin.test/api/auth/otp', {
  method: 'POST', headers: cookie ? { cookie } : {}, body: code ? JSON.stringify({ code }) : undefined,
});
const lastCode = () => state.codes.at(-1)!;
const wrong = () => (lastCode() === '000000' ? '111111' : '000000');

async function signIn(cookie?: string) {
  expect((await send(request(cookie))).status).toBe(200);
  return verify(request(cookie, lastCode()));
}
const deviceCookie = (response: Response) => response.headers.getSetCookie().find((c) => c.startsWith('admin_device='))!.split(';')[0];
async function spendPublicBudget() {
  expect((await send(request())).status).toBe(200);
  for (let i = 0; i < 5; i += 1) await verify(request(undefined, wrong()));
  expect((await send(request())).status).toBe(429);
}

beforeEach(() => {
  state.tables = {}; state.sends = {}; state.codes = []; state.trustedMissing = false; state.afterRead = undefined;
  process.env.ADMIN_USER_ID = '00000000-0000-4000-8000-000000000001';
  process.env.ADMIN_OTP_EMAIL = 'admin@example.com';
  process.env.ADMIN_2FA_SECRET = 'x'.repeat(40);
});

describe('admin sign-in lanes', () => {
  it('lets a browser that signed in before get in while strangers are locked out', async () => {
    const first = await signIn();
    expect(first.status).toBe(200);
    const device = deviceCookie(first);
    state.sends = {};
    await spendPublicBudget();
    expect((await signIn(device)).status).toBe(200);
  });

  it('gives a made-up device cookie nothing', async () => {
    await spendPublicBudget();
    state.sends = {};
    expect((await send(request('admin_device=device.1.9999999999.forged'))).status).toBe(429);
  });

  it('does not accept a session cookie as a device cookie', async () => {
    const first = await signIn();
    const session = first.headers.getSetCookie().find((c) => c.startsWith('admin_session='))!.split(';')[0];
    state.sends = {};
    await spendPublicBudget();
    state.sends = {};
    expect((await send(request(session.replace('admin_session', 'admin_device')))).status).toBe(429);
  });

  it('keeps sign-in working before the migration is applied', async () => {
    const device = deviceCookie(await signIn());
    state.trustedMissing = true;
    state.sends = {};
    expect((await signIn(device)).status).toBe(200);
  });

  it('keeps guesses made while a new code is being written', async () => {
    expect((await send(request())).status).toBe(200);
    state.afterRead = () => { state.tables.admin_otp_challenges!.attempts += 3; };
    expect((await send(request())).status).toBe(200);
    expect(state.tables.admin_otp_challenges!.attempts).toBe(3);
  });

  it('stops emailing codes after twenty in a day', async () => {
    expect((await send(request())).status).toBe(200);
    // Forget the minute and hour counters; the day one keeps counting.
    const dayKey = Object.keys(state.sends)[2]!;
    state.sends = { [dayKey]: 20 };
    expect((await send(request())).status).toBe(429);
  });
});

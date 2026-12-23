import { beforeEach, describe, expect, it, vi } from 'vitest';

// Affiliate attribution rules (migration 20261223100000_affiliates.sql):
// first valid lead wins, the affiliate's own number never counts, paused
// affiliates don't count, and a failure never blocks sign-in.
const db = vi.hoisted(() => ({
  leads: [] as unknown[],
  leadsError: null as unknown,
  upserts: [] as Record<string, unknown>[],
  updates: 0,
}));
function chain(result: () => unknown) {
  const c: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'is', 'gte', 'order', 'in']) c[m] = () => c;
  c.limit = async () => result();
  c.then = (ok: (v: unknown) => unknown) => Promise.resolve(result()).then(ok);
  return c;
}
vi.mock('../db/supabase.js', () => ({
  supabase: {
    from: (table: string) => {
      if (table === 'affiliate_leads') {
        return {
          ...chain(() => ({ data: db.leads, error: db.leadsError })),
          update: () => { db.updates += 1; return chain(() => ({ error: null })); },
        };
      }
      return {
        upsert: async (row: Record<string, unknown>) => { db.upserts.push(row); return { error: null }; },
      };
    },
  },
}));
vi.mock('./logger.js', () => ({ logger: { warn: vi.fn() } }));
import { attributeAffiliateSignup, codeFromInstallReferrer, inviterName, normalizeAffiliateCode, visitorHash } from './affiliates.js';

const PHONE = '+919876543210';
const lead = (id: string, affiliatePhone: string, status = 'active') =>
  ({ id, affiliate_id: `aff-${id}`, created_at: '2026-12-01T00:00:00Z', affiliates: { phone: affiliatePhone, status } });

beforeEach(() => {
  db.leads = []; db.leadsError = null; db.upserts = []; db.updates = 0;
});

it('accepts only 6-char codes from the unambiguous alphabet', () => {
  expect(normalizeAffiliateCode(' k7m2qp ')).toBe('K7M2QP');
  expect(normalizeAffiliateCode('K7M2Q0')).toBeNull(); // 0 is excluded
  expect(normalizeAffiliateCode('K7M2QPX')).toBeNull();
  expect(normalizeAffiliateCode(42)).toBeNull();
});

it('hashes visitor ids and never stores them raw', () => {
  const h = visitorHash('0123456789abcdef-visitor');
  expect(h).toMatch(/^[0-9a-f]{64}$/);
  expect(h).not.toContain('visitor');
  expect(visitorHash('short')).toBeNull();
});

it('credits the first valid lead and marks it claimed', async () => {
  db.leads = [lead('1', '+919000000001'), lead('2', '+919000000002')];
  await attributeAffiliateSignup('user-1', PHONE);
  expect(db.upserts).toEqual([{ user_id: 'user-1', affiliate_id: 'aff-1', lead_id: '1', method: 'landing_phone' }]);
  expect(db.updates).toBe(1);
});

it('skips the affiliate’s own number and paused affiliates', async () => {
  db.leads = [lead('1', PHONE), lead('2', '+919000000002', 'paused'), lead('3', '+919000000003')];
  await attributeAffiliateSignup('user-1', PHONE);
  expect(db.upserts.map((u) => u.lead_id)).toEqual(['3']);
});

it('does nothing without a lead', async () => {
  await attributeAffiliateSignup('user-1', PHONE);
  expect(db.upserts).toEqual([]);
  expect(db.updates).toBe(0);
});

it('never throws, so sign-in continues when the database fails', async () => {
  db.leadsError = new Error('db down');
  await expect(attributeAffiliateSignup('user-1', PHONE)).resolves.toBeUndefined();
  expect(db.upserts).toEqual([]);
});

describe('codeFromInstallReferrer', () => {
  it('reads the affiliate code the website sends to Google Play', () => {
    expect(codeFromInstallReferrer('utm_source=aff_LTFM96&utm_medium=qr')).toBe('LTFM96');
    expect(codeFromInstallReferrer('utm_medium=qr&utm_source=aff_ltfm96')).toBe('LTFM96');
  });
  it('ignores organic installs, printed QR codes and junk', () => {
    for (const raw of ['utm_source=google-play&utm_medium=organic', 'utm_source=bag&utm_medium=qr', 'utm_source=aff_LTFM9', 'utm_source=aff_LTFM96X', 'utm_source=aff_O0O0O0', '', null, 42]) {
      expect(codeFromInstallReferrer(raw)).toBeNull();
    }
  });
});

describe('inviterName', () => {
  it('shows a shop in full and a person by first name', () => {
    expect(inviterName({ name: '  Shree   Kirana Stores ', kind: 'shop' })).toBe('Shree Kirana Stores');
    expect(inviterName({ name: 'Priya Shetty', kind: 'promoter' })).toBe('Priya');
    expect(inviterName({ name: 'Ravi Kumar', kind: 'rider' })).toBe('Ravi');
    expect(inviterName({ name: 'x'.repeat(60), kind: 'shop' })).toHaveLength(40);
  });
});

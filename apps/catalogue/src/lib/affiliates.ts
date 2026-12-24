// Affiliates in the catalogue site: same tables and rules as admin
// (apps/admin/src/app/api/affiliates) and backend migration
// 20261223100000_affiliates.sql. Service-role only; every route calls
// requireEditor() first. Phones leave this file masked, except reveal(),
// which writes admin_audit_log BEFORE returning the number.
import 'server-only';
import { db } from './supabase';
import {
  AFFILIATE_KINDS, affiliateLinks, canonicalPhone, clicksByDay, deliveredByCustomer, generateAffiliateCode,
  maskPhone, phoneVariants, toStats, type AffiliateKind,
} from './affiliateRules';

export class AffiliateInputError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export async function listAffiliates() {
  const [affRes, statsRes] = await Promise.all([
    db.from('affiliates').select('id, code, kind, name, phone, area, status, created_at').order('created_at', { ascending: false }).limit(1000),
    db.from('affiliate_stats').select('*'),
  ]);
  if (affRes.error) throw affRes.error;
  if (statsRes.error) throw statsRes.error;
  const stats = new Map((statsRes.data ?? []).map((s) => [s.affiliate_id as string, toStats(s)]));
  return (affRes.data ?? []).map((a) => ({
    id: a.id as string, code: a.code as string, kind: a.kind as string, name: a.name as string,
    phoneMasked: maskPhone(a.phone), area: a.area as string | null, status: a.status as string, createdAt: a.created_at as string,
    ...affiliateLinks(a.code), stats: stats.get(a.id) ?? toStats(null),
  }));
}

export async function createAffiliate(body: Record<string, unknown>, editorEmail: string) {
  const name = clean(body.name, 80);
  const phone = canonicalPhone(body.phone);
  const kind = (AFFILIATE_KINDS as readonly string[]).includes(String(body.kind)) ? (body.kind as AffiliateKind) : null;
  const area = clean(body.area, 80) || null;
  const notes = clean(body.notes, 500) || null;
  if (name.length < 2) throw new AffiliateInputError('Enter the affiliate’s name.');
  if (!phone) throw new AffiliateInputError('Enter a valid 10-digit mobile number.');
  if (!kind) throw new AffiliateInputError('Choose a type.');

  const { data: dupe, error: dupeError } = await db.from('affiliates').select('id, code').eq('phone', phone).maybeSingle();
  if (dupeError) throw dupeError;
  if (dupe) throw new AffiliateInputError(`This number already has a link (${dupe.code}).`, 409);

  // One person can have several users rows in old phone formats: prefer the
  // rider row for a rider link.
  const { data: users, error: usersError } = await db.from('users').select('id, role').in('phone', phoneVariants(phone)).limit(5);
  if (usersError) throw usersError;
  const user = users?.find((u) => u.role === 'rider') ?? users?.[0] ?? null;
  if (kind === 'rider' && user?.role !== 'rider') {
    throw new AffiliateInputError('No rider uses this number. Check the number or choose another type.');
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateAffiliateCode();
    const { data, error } = await db.from('affiliates')
      .insert({ code, kind, name, phone, area, notes, user_id: user?.id ?? null, created_by: `catalogue:${editorEmail}` })
      .select('id, code').single();
    if (!error) return { id: data.id as string, code: data.code as string, ...affiliateLinks(data.code) };
    if (error.code !== '23505') throw error;
    if (/phone/.test(error.message)) throw new AffiliateInputError('This number already has a link.', 409);
  }
  throw new Error('Could not create a unique code. Try again.');
}

export async function affiliateDetail(id: string) {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const [affRes, statsRes, clicksRes, attRes] = await Promise.all([
    db.from('affiliates').select('id, code, kind, name, phone, area, notes, status, created_at, created_by').eq('id', id).maybeSingle(),
    db.from('affiliate_stats').select('*').eq('affiliate_id', id).maybeSingle(),
    db.from('affiliate_clicks').select('created_at, source').eq('affiliate_id', id).gte('created_at', since).limit(20000),
    db.from('affiliate_attributions').select('user_id, created_at, users(name, phone)').eq('affiliate_id', id).order('created_at', { ascending: false }).limit(1000),
  ]);
  for (const r of [affRes, statsRes, clicksRes, attRes]) if (r.error) throw r.error;
  const a = affRes.data;
  if (!a) return null;

  const attributions = attRes.data ?? [];
  const joinedAt = new Map(attributions.map((t) => [t.user_id as string, t.created_at as string]));
  const { data: orders, error: ordersError } = joinedAt.size
    ? await db.from('orders').select('customer_id, total, placed_at').eq('status', 'delivered').in('customer_id', [...joinedAt.keys()])
    : { data: [], error: null };
  if (ordersError) throw ordersError;
  const perUser = deliveredByCustomer(orders ?? [], joinedAt);

  return {
    affiliate: {
      id: a.id, code: a.code, kind: a.kind, name: a.name, phoneMasked: maskPhone(a.phone), area: a.area, notes: a.notes,
      status: a.status, createdAt: a.created_at, createdBy: a.created_by, ...affiliateLinks(a.code),
    },
    stats: toStats(statsRes.data),
    clicksByDay: clicksByDay(clicksRes.data ?? []),
    customers: attributions.map((t) => {
      const u = t.users as unknown as { name: string | null; phone: string | null } | null;
      const o = perUser.get(t.user_id as string);
      return {
        userId: t.user_id as string, name: u?.name ?? null, phoneMasked: maskPhone(u?.phone), joinedAt: t.created_at as string,
        deliveredOrders: o?.count ?? 0, deliveredAmount: o?.amount ?? 0, lastDeliveredAt: o?.last ?? null,
      };
    }),
  };
}

// Pause / resume, or edit name, area and notes. Code and phone never change.
export async function updateAffiliate(id: string, body: Record<string, unknown>) {
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status === 'active' || body.status === 'paused') patch.status = body.status;
  if (typeof body.name === 'string') {
    const name = clean(body.name, 80);
    if (name.length < 2) throw new AffiliateInputError('Enter the affiliate’s name.');
    patch.name = name;
  }
  if (typeof body.area === 'string') patch.area = clean(body.area, 80) || null;
  if (typeof body.notes === 'string') patch.notes = clean(body.notes, 500) || null;
  const { data, error } = await db.from('affiliates').update(patch).eq('id', id).select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new AffiliateInputError('Not found.', 404);
}

// One full number: the affiliate's own, or a customer THIS affiliate brought.
// No audit row, no number.
export async function revealPhone(id: string, userId: string | null, editorEmail: string): Promise<string> {
  let phone: string | null = null;
  if (userId) {
    const { data, error } = await db.from('affiliate_attributions').select('users(phone)').eq('affiliate_id', id).eq('user_id', userId).maybeSingle();
    if (error) throw error;
    phone = (data?.users as unknown as { phone: string | null } | null)?.phone ?? null;
  } else {
    const { data, error } = await db.from('affiliates').select('phone').eq('id', id).maybeSingle();
    if (error) throw error;
    phone = data?.phone ?? null;
  }
  if (!phone) throw new AffiliateInputError('Not found.', 404);
  const { error: logError } = await db.from('admin_audit_log').insert({
    actor: `catalogue:${editorEmail}`, action: 'reveal_phone', target_type: userId ? 'affiliate_customer' : 'affiliate',
    target_id: userId ?? id, details: { affiliate_id: id, via: 'catalogue' },
  });
  if (logError) throw logError;
  return phone;
}

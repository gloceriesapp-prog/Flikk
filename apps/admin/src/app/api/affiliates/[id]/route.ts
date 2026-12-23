// One affiliate: stats, clicks per day (last 30 days), and the customers they
// brought with DELIVERED orders only. Phones are masked; see ./reveal.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isUuid } from '@/lib/orders/adminActor';
import { affiliateLinks, maskPhone, toStats } from '@/lib/affiliates';

const dayKey = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10); // IST day

export async function GET(_request: Request, ctx: RouteContext<'/api/affiliates/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  try {
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [affRes, statsRes, clicksRes, attRes] = await Promise.all([
      supabaseAdmin.from('affiliates').select('id, code, kind, name, phone, area, notes, status, created_at, created_by').eq('id', id).maybeSingle(),
      supabaseAdmin.from('affiliate_stats').select('*').eq('affiliate_id', id).maybeSingle(),
      supabaseAdmin.from('affiliate_clicks').select('created_at, source').eq('affiliate_id', id).gte('created_at', since).limit(20000),
      supabaseAdmin.from('affiliate_attributions').select('user_id, created_at, users(name, phone)').eq('affiliate_id', id).order('created_at', { ascending: false }).limit(1000),
    ]);
    for (const r of [affRes, statsRes, clicksRes, attRes]) if (r.error) throw r.error;
    const a = affRes.data;
    if (!a) return NextResponse.json({ error: 'Not found.' }, { status: 404 });

    const attributions = attRes.data ?? [];
    const userIds = attributions.map((t) => t.user_id as string);
    const { data: orders, error: ordersError } = userIds.length
      ? await supabaseAdmin.from('orders').select('customer_id, total, placed_at').eq('status', 'delivered').in('customer_id', userIds)
      : { data: [], error: null };
    if (ordersError) throw ordersError;
    const joinedAt = new Map(attributions.map((t) => [t.user_id as string, t.created_at as string]));
    const perUser = new Map<string, { count: number; amount: number; last: string | null }>();
    for (const o of orders ?? []) {
      const uid = o.customer_id as string;
      // Only orders after they joined via this link. Compare as instants:
      // timestamp strings vary in fraction length, so string order can lie.
      if (Date.parse(o.placed_at as string) < Date.parse(joinedAt.get(uid) ?? '')) continue;
      const e = perUser.get(uid) ?? { count: 0, amount: 0, last: null };
      e.count += 1;
      e.amount += Number(o.total ?? 0);
      if (!e.last || Date.parse(o.placed_at as string) > Date.parse(e.last)) e.last = o.placed_at as string;
      perUser.set(uid, e);
    }

    const days = new Map<string, { day: string; link: number; qr: number }>();
    for (let i = 29; i >= 0; i--) { const d = dayKey(new Date(Date.now() - i * 86_400_000).toISOString()); days.set(d, { day: d, link: 0, qr: 0 }); }
    for (const c of clicksRes.data ?? []) { const d = days.get(dayKey(c.created_at as string)); if (d) d[c.source === 'qr' ? 'qr' : 'link'] += 1; }

    return NextResponse.json({
      affiliate: { id: a.id, code: a.code, kind: a.kind, name: a.name, phoneMasked: maskPhone(a.phone), area: a.area, notes: a.notes, status: a.status, createdAt: a.created_at, createdBy: a.created_by, ...affiliateLinks(a.code) },
      stats: toStats(statsRes.data),
      clicksByDay: [...days.values()],
      customers: attributions.map((t) => {
        const u = t.users as unknown as { name: string | null; phone: string | null } | null;
        const o = perUser.get(t.user_id as string);
        return { userId: t.user_id, name: u?.name ?? null, phoneMasked: maskPhone(u?.phone), joinedAt: t.created_at, deliveredOrders: o?.count ?? 0, deliveredAmount: o?.amount ?? 0, lastDeliveredAt: o?.last ?? null };
      }),
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not load the affiliate.' }, { status: 500 });
  }
}

// Pause / resume, or edit name, area and notes. The code and phone never change.
export async function PATCH(request: Request, ctx: RouteContext<'/api/affiliates/[id]'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status === 'active' || body.status === 'paused') patch.status = body.status;
  if (typeof body.name === 'string') {
    const name = body.name.trim().replace(/\s+/g, ' ').slice(0, 80);
    if (name.length < 2) return NextResponse.json({ error: 'Enter the affiliate’s name.' }, { status: 400 });
    patch.name = name;
  }
  if (typeof body.area === 'string') patch.area = body.area.trim().slice(0, 80) || null;
  if (typeof body.notes === 'string') patch.notes = body.notes.trim().slice(0, 500) || null;
  const { error } = await supabaseAdmin.from('affiliates').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

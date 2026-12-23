// Affiliates list + create. Service-role; tables have no client access.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { AFFILIATE_KINDS, affiliateLinks, canonicalPhone, generateAffiliateCode, maskPhone, phoneVariants, toStats, type AffiliateKind } from '@/lib/affiliates';

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const [affRes, statsRes] = await Promise.all([
      supabaseAdmin.from('affiliates').select('id, code, kind, name, phone, area, status, created_at').order('created_at', { ascending: false }).limit(1000),
      supabaseAdmin.from('affiliate_stats').select('*'),
    ]);
    if (affRes.error) throw affRes.error;
    if (statsRes.error) throw statsRes.error;
    const stats = new Map((statsRes.data ?? []).map((s) => [s.affiliate_id as string, toStats(s)]));
    return NextResponse.json({
      affiliates: (affRes.data ?? []).map((a) => ({
        id: a.id, code: a.code, kind: a.kind, name: a.name, phoneMasked: maskPhone(a.phone), area: a.area,
        status: a.status, createdAt: a.created_at, ...affiliateLinks(a.code), stats: stats.get(a.id) ?? toStats(null),
      })),
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not load affiliates.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }

  const name = clean(body.name, 80);
  const phone = canonicalPhone(body.phone);
  const kind = (AFFILIATE_KINDS as readonly string[]).includes(String(body.kind)) ? (body.kind as AffiliateKind) : null;
  const area = clean(body.area, 80) || null;
  const notes = clean(body.notes, 500) || null;
  if (name.length < 2) return NextResponse.json({ error: 'Enter the affiliate’s name.' }, { status: 400 });
  if (!phone) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
  if (!kind) return NextResponse.json({ error: 'Choose a type.' }, { status: 400 });

  try {
    const { data: dupe } = await supabaseAdmin.from('affiliates').select('id, code').eq('phone', phone).maybeSingle();
    if (dupe) return NextResponse.json({ error: `This number already has a link (${dupe.code}).`, existingId: dupe.id }, { status: 409 });

    // Link to an existing account (e.g. a rider) when the number has one.
    // Legacy rows may store the same number as +91…, 91… or bare 10 digits, so
    // one person can have several rows: prefer the rider row for a rider link.
    const { data: users, error: usersError } = await supabaseAdmin.from('users').select('id, role').in('phone', phoneVariants(phone)).limit(5);
    if (usersError) throw usersError;
    const user = users?.find((u) => u.role === 'rider') ?? users?.[0] ?? null;
    if (kind === 'rider' && user?.role !== 'rider') {
      return NextResponse.json({ error: 'No approved rider uses this number. Check the number or choose another type.' }, { status: 400 });
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateAffiliateCode();
      const { data, error } = await supabaseAdmin
        .from('affiliates')
        .insert({ code, kind, name, phone, area, notes, user_id: user?.id ?? null, created_by: actor.email })
        .select('id, code')
        .single();
      if (!error) return NextResponse.json({ id: data.id, code: data.code, ...affiliateLinks(data.code) }, { status: 201 });
      if (error.code !== '23505') throw error;
      if (/phone/.test(error.message)) return NextResponse.json({ error: 'This number already has a link.' }, { status: 409 });
    }
    throw new Error('Could not create a unique code. Try again.');
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not create the affiliate.' }, { status: 500 });
  }
}

// One affiliate: stats, clicks per day, customers brought (delivered orders
// only, phones masked). PATCH pauses/resumes or edits name, area, notes.
import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { AffiliateInputError, affiliateDetail, updateAffiliate } from '@/lib/affiliates';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  try {
    const detail = await affiliateDetail(id);
    return detail ? NextResponse.json(detail) : NextResponse.json({ error: 'Not found.' }, { status: 404 });
  } catch (err) {
    console.error('affiliate detail failed', err);
    return NextResponse.json({ error: 'Could not load the affiliate.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  try {
    await updateAffiliate(id, body);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AffiliateInputError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('affiliate update failed', err);
    return NextResponse.json({ error: 'Could not update the link.' }, { status: 500 });
  }
}

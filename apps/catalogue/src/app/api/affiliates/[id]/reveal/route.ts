// Shows one full phone number and logs it in admin_audit_log first
// (actor catalogue:<editor email>). No audit row, no number.
import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { AffiliateInputError, revealPhone } from '@/lib/affiliates';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { email, denied } = await requireEditor();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const body = (await request.json().catch(() => ({}))) as { userId?: unknown };
  const userId = typeof body?.userId === 'string' && UUID.test(body.userId) ? body.userId : null;
  try {
    return NextResponse.json({ phone: await revealPhone(id, userId, email) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    if (err instanceof AffiliateInputError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('affiliate reveal failed', err);
    return NextResponse.json({ error: 'Could not show the number.' }, { status: 500 });
  }
}

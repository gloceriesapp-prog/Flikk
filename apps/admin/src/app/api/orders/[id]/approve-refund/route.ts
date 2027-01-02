// "Approve" on the Refunds page — approve_refund (migration 20261229100000).
// Only marks the durable refund job approved; the backend worker is the one
// place that calls Razorpay. The RPC refuses a second approval or an amount
// that changed since the admin saw it, and audits who approved.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { adminRpcErrorResponse, isUuid } from '@/lib/orders/adminActor';

export async function POST(request: Request, ctx: RouteContext<'/api/orders/[id]/approve-refund'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { expectedPaise?: unknown } | null;
  const expected = body?.expectedPaise;
  if (typeof expected !== 'number' || !Number.isSafeInteger(expected) || expected <= 0) {
    return NextResponse.json({ error: 'Reload the page and try again.' }, { status: 400 });
  }

  try {
    const { error } = await supabaseAdmin.rpc('approve_refund', { p_order: id, p_admin_email: actor.email, p_expected_paise: expected });
    if (error) {
      const mapped = adminRpcErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
    return NextResponse.json({ approved: true });
  } catch (err) {
    console.error('Refund approval failed', { code: (err as { code?: string } | null)?.code });
    return NextResponse.json({ error: 'Could not approve the refund. Please try again.' }, { status: 500 });
  }
}

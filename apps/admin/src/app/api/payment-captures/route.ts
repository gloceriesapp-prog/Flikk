import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { manualRefundReference } from '@/lib/refunds/failedDeliveryRefund';
export async function GET() {
  const { denied } = await requireAdmin(); if (denied) return denied;
  const { data, error } = await supabaseAdmin.from('payment_capture_inbox')
    .select('payment_id,provider_order_id,amount_paise,currency,reason,created_at,state')
    .in('state', ['unmatched', 'review']).order('created_at').limit(100);
  if (error) return NextResponse.json({ error: 'Capture review is unavailable. Check the payment reconciliation migration.' }, { status: 503 });
  return NextResponse.json({ captures: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } });
}
// Only records an investigation/refund performed by an operator. Never issues money.
export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin(); if (denied) return denied;
  const body = await request.json().catch(() => null);
  const reference = manualRefundReference(body?.reference);
  if (!/^pay_[A-Za-z0-9]+$/.test(body?.paymentId ?? '') || !reference) return NextResponse.json({ error: 'A payment reference and investigation/refund reference are required.' }, { status: 400 });
  const { error } = await supabaseAdmin.rpc('resolve_payment_capture', { p_payment_id: body.paymentId, p_reference: reference, p_admin_email: actor.email });
  return error ? NextResponse.json({ error: 'Could not resolve capture. Refresh and try again.' }, { status: 409 }) : NextResponse.json({ ok: true });
}

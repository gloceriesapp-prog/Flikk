// Add (+) or take back (−) money for a store with a reason, e.g. part of an
// order refunded after delivery. post_store_adjustment is idempotent per key
// and audited.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isUuid } from '@/lib/orders/adminActor';
import { ledgerErrorMessage, rupeesToPaise } from '@/lib/storeLedger';

export async function POST(request: Request, { params }: { params: Promise<{ storeId: string }> }) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { storeId } = await params;
  if (!isUuid(storeId)) return NextResponse.json({ error: 'Unknown store.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { amount?: unknown; reason?: unknown; orderId?: unknown; idempotencyKey?: unknown } | null;
  const amountPaise = rupeesToPaise(body?.amount);
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
  const orderId = body?.orderId == null || body.orderId === '' ? null : body.orderId;
  const key = typeof body?.idempotencyKey === 'string' ? body.idempotencyKey : '';
  if (amountPaise === null || amountPaise === 0) return NextResponse.json({ error: 'Enter a non-zero amount in rupees (− to take back).' }, { status: 400 });
  if (orderId !== null && !isUuid(orderId)) return NextResponse.json({ error: 'Unknown order.' }, { status: 400 });
  if (!/^[A-Za-z0-9-]{8,180}$/.test(key)) return NextResponse.json({ error: 'Reload the page and try again.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.rpc('post_store_adjustment', {
    p_store: storeId, p_amount_paise: amountPaise, p_reason: reason, p_order: orderId, p_admin_email: actor.email, p_idempotency_key: key,
  });
  if (error) {
    const message = ledgerErrorMessage(error);
    return NextResponse.json({ error: message ?? 'Could not save the adjustment.' }, { status: message ? 409 : 500 });
  }
  return NextResponse.json(data);
}

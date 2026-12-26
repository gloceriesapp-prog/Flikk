// Shows one customer number in full: their sign-in number, or with `orderId`
// the recipient number on that order. Every reveal is recorded (DPDP).
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isUuid } from '@/lib/orders/adminActor';
import { recordAdminAudit } from '@/lib/audit';

export async function POST(request: Request, ctx: RouteContext<'/api/customers/[id]/reveal'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { orderId?: unknown } | null;
  const orderId = typeof body?.orderId === 'string' && isUuid(body.orderId) ? body.orderId : null;

  try {
    let phone: string | null = null;
    if (orderId) {
      // Only an order of THIS customer can be revealed here.
      const { data: order, error } = await supabaseAdmin.from('orders').select('address_id, delivery_address_at_order').eq('id', orderId).eq('customer_id', id).maybeSingle();
      if (error) throw error;
      const snapshot = order?.delivery_address_at_order as { recipient_phone?: string } | null | undefined;
      phone = snapshot?.recipient_phone ?? null;
      if (!phone && order && !snapshot) {
        const { data: address, error: addressError } = await supabaseAdmin.from('addresses').select('recipient_phone').eq('id', order.address_id).maybeSingle();
        if (addressError) throw addressError;
        phone = address?.recipient_phone ?? null;
      }
    } else {
      const { data, error } = await supabaseAdmin.from('users').select('phone').eq('id', id).eq('role', 'customer').maybeSingle();
      if (error) throw error;
      phone = data?.phone ?? null;
    }
    if (!phone) return NextResponse.json({ error: 'No number on file.' }, { status: 404 });
    await recordAdminAudit(actor, 'reveal_phone', orderId ? 'order_recipient' : 'customer', orderId ?? id, orderId ? { customer_id: id } : {});
    return NextResponse.json({ phone }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not reveal.' }, { status: 500 });
  }
}

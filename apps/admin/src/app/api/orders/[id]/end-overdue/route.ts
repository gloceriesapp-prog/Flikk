// Admin ends a late order a rider has already picked up —
// admin_fail_overdue_order (migration 20261213090000). out_for_delivery ->
// failed, reason delivery_timeout: the existing triggers refund an online
// payment and tell the customer; the store is still paid. Single orders only.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createNotification } from '@/lib/notification';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { adminReason, adminRpcErrorResponse, isUuid } from '@/lib/orders/adminActor';

export async function POST(request: Request, ctx: RouteContext<'/api/orders/[id]/end-overdue'>) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = adminReason(body?.reason);
  if (!reason) return NextResponse.json({ error: 'Enter a reason (3-300 characters).' }, { status: 400 });

  try {
    const { data, error } = await supabaseAdmin.rpc('admin_fail_overdue_order', { p_order: id, p_reason: reason, p_admin_email: actor.email });
    if (error) {
      const mapped = adminRpcErrorResponse(error);
      if (mapped) return mapped;
      throw error;
    }
    const result = data as { rider_id: string | null; order_number: string | null; store_paid: boolean };
    if (result.rider_id) {
      void createNotification({
        userId: result.rider_id,
        title: 'Delivery ended',
        body: `Order ${result.order_number ?? id.slice(0, 6).toUpperCase()} was ended by admin. Don't deliver it; return the items to the store.`,
        type: 'general',
        orderId: id,
      });
    }
    return NextResponse.json({ status: 'failed', storePaid: result.store_paid });
  } catch (err) {
    console.error('Admin end-overdue failed', { code: (err as { code?: string } | null)?.code });
    return NextResponse.json({ error: 'Could not end the order. Please try again.' }, { status: 500 });
  }
}

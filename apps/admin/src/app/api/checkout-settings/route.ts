// Checkout settings: cash on delivery / online payment switches and the
// platform-wide minimum order value (platform_settings, migration 117).
// The backend reads them on every checkout: GET /payments/availability (the
// customer app hides a switched-off method), POST /orders and /trips refuse a
// switched-off method, POST /payments/create-order and the UPI routes refuse to
// start an online payment while online is off, and the quote/order routes
// enforce the minimum on the item subtotal. The backend env stays a hard kill
// (no Razorpay keys or ONLINE_PAYMENTS_DISABLED=true / COD_DISABLED=true).
// Writes go through admin_update_checkout_settings, audited in
// admin_control_audit.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { adminRpcErrorResponse } from '@/lib/orders/adminActor';

interface SettingsRow {
  cod_enabled: boolean;
  online_payments_enabled: boolean;
  min_order_value: number | string;
  cod_max_order_paise?: number | string;
  cod_max_open_orders?: number;
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const [settingsRes, auditRes] = await Promise.all([
      supabaseAdmin.from('platform_settings').select('cod_enabled, online_payments_enabled, min_order_value, cod_max_order_paise, cod_max_open_orders').limit(1).single(),
      supabaseAdmin
        .from('admin_control_audit')
        .select('id, detail, admin_email, created_at')
        .eq('action', 'checkout_settings_update')
        .order('created_at', { ascending: false })
        .limit(10),
    ]);
    if (settingsRes.error) throw settingsRes.error;
    if (auditRes.error) throw auditRes.error;
    const row = settingsRes.data as unknown as SettingsRow;
    return NextResponse.json({
      codEnabled: row.cod_enabled,
      onlinePaymentsEnabled: row.online_payments_enabled,
      minOrderValue: Number(row.min_order_value),
      // COD limits (migration 20261205090000): 0 = off.
      codMaxOrderValue: Number(row.cod_max_order_paise ?? 0) / 100,
      codMaxOpenOrders: Number(row.cod_max_open_orders ?? 0),
      history: (auditRes.data ?? []).map((a) => ({ id: a.id, detail: a.detail, adminEmail: a.admin_email, createdAt: a.created_at })),
    });
  } catch {
    return NextResponse.json({ error: 'Could not load checkout settings. Apply migration 117 if this is a new database.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { actor, denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { codEnabled?: unknown; onlinePaymentsEnabled?: unknown; minOrderValue?: unknown; codMaxOrderValue?: unknown; codMaxOpenOrders?: unknown } | null;
  const minOrderValue = Number(body?.minOrderValue);
  if (typeof body?.codEnabled !== 'boolean' || typeof body.onlinePaymentsEnabled !== 'boolean' || !Number.isFinite(minOrderValue)) {
    return NextResponse.json({ error: 'Give both payment switches and a minimum order value.' }, { status: 400 });
  }
  const codMaxOrderPaise = Math.round(Number(body.codMaxOrderValue) * 100);
  const codMaxOpenOrders = Number(body.codMaxOpenOrders);
  if (!Number.isSafeInteger(codMaxOrderPaise) || codMaxOrderPaise < 0 || !Number.isInteger(codMaxOpenOrders) || codMaxOpenOrders < 0) {
    return NextResponse.json({ error: 'Give a COD order limit and an open COD order limit (0 = no limit).' }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.rpc('admin_update_checkout_settings', {
    p_cod: body.codEnabled,
    p_online: body.onlinePaymentsEnabled,
    p_min_order: minOrderValue,
    p_admin_email: actor.email,
  });
  if (error) {
    const mapped = adminRpcErrorResponse(error);
    if (mapped) return mapped;
    return NextResponse.json({ error: 'Could not save checkout settings.' }, { status: 500 });
  }
  const limits = await supabaseAdmin.rpc('admin_update_cod_limits', {
    p_max_order_paise: codMaxOrderPaise, p_max_open: codMaxOpenOrders, p_admin_email: actor.email,
  });
  if (limits.error) {
    const mapped = adminRpcErrorResponse(limits.error);
    if (mapped) return mapped;
    return NextResponse.json({ error: 'Payment switches saved, but the COD limits could not be saved.' }, { status: 500 });
  }
  const saved = data as SettingsRow;
  return NextResponse.json({ codEnabled: saved.cod_enabled, onlinePaymentsEnabled: saved.online_payments_enabled, minOrderValue: Number(saved.min_order_value), codMaxOrderValue: codMaxOrderPaise / 100, codMaxOpenOrders });
}

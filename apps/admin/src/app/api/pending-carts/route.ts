// Pending carts: every signed-in customer with items saved in their cart and
// no order since, with the reminders sent (backend migration 20261207090000).
// Value is an estimate at today's catalogue prices, in paise.
import { maskPhone } from '@/lib/affiliates';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';

export interface PendingCart {
  customerId: string; customerName: string | null; phone: string | null;
  lines: number; itemCount: number; estimatedPaise: number;
  updatedAt: string; remindersSent: number; lastRemindedAt: string | null;
  items: { name: string; quantity: number; pricePaise: number }[];
}

interface Row {
  customer_id: string; customer_name: string | null; phone: string | null; lines: number; item_count: number;
  estimated_paise: number; updated_at: string; reminders_sent: number; last_reminded_at: string | null;
  items: PendingCart['items'];
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { data, error } = await supabaseAdmin.rpc('admin_pending_carts', { p_limit: 500 });
  if (error) return NextResponse.json({ error: 'Could not load pending carts.' }, { status: 500 });
  const carts: PendingCart[] = ((data ?? []) as Row[]).map((r) => ({
    customerId: r.customer_id, customerName: r.customer_name, phone: r.phone && maskPhone(r.phone), lines: r.lines, itemCount: r.item_count,
    estimatedPaise: Number(r.estimated_paise), updatedAt: r.updated_at, remindersSent: r.reminders_sent,
    lastRemindedAt: r.last_reminded_at, items: r.items ?? [],
  }));
  return NextResponse.json(carts, { headers: { 'Cache-Control': 'private, no-store' } });
}

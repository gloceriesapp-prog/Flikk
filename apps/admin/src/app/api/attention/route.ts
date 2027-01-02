// TopNav bell: what needs a human right now, as counts, each mapped to the
// page that resolves it. One SQL aggregate (admin_attention_counts,
// migration 118) instead of fetching every row to count it.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { ATTENTION_THRESHOLD_MINUTES } from '@/lib/mock-data';
import { countRefundsAwaitingApproval } from '@/lib/refunds/pending';

export interface AttentionItem {
  key: string;
  label: string;
  count: number;
  href: string;
}

const ITEMS: { key: string; label: string; href: string }[] = [
  { key: 'pendingStoreApplications', label: 'Store applications to review', href: '/approvals' },
  { key: 'pendingStoreUpdates', label: 'Partner store updates to review', href: '/approvals' },
  { key: 'pendingRiderApplications', label: 'Rider applications to review', href: '/approvals' },
  { key: 'pendingProducts', label: 'Products / photos awaiting approval', href: '/approvals' },
  { key: 'refundsAwaitingApproval', label: 'Refunds waiting for your approval', href: '/refunds' },
  { key: 'refundsNeedingAction', label: 'Refunds failed or needing manual action', href: '/refunds' },
  { key: 'openSupportTickets', label: 'Support requests waiting for a reply', href: '/support' },
  // Meat or fish past the ready time the shop gave, still not packed.
  { key: 'lateToPack', label: 'Meat or fish orders late to pack (call the shop)', href: '/orders' },
  { key: 'noRiderFound', label: 'Orders no rider accepted (assign one)', href: '/dispatch' },
  // Delivery SLA (migration 20261213090000): picked up and late (call the
  // rider), and late orders alert-only mode would have cancelled (24 h).
  { key: 'slaOverdue', label: 'Orders picked up but late (call the rider)', href: '/orders' },
  { key: 'slaWouldCancel', label: 'Late orders auto-cancel would have cancelled (24 h)', href: '/settings#delivery-sla' },
  { key: 'stuckOrders', label: `Orders with no rider for ${ATTENTION_THRESHOLD_MINUTES}+ min`, href: '/orders' },
];

// Delivery SLA counts. Best-effort: before the migration is applied (or on a
// blip) they read 0 and the rest of the bell still loads.
async function slaCounts() {
  try {
    const since = new Date(Date.now() - 24 * 3600_000).toISOString();
    const [overdue, would] = await Promise.all([
      // Still out for delivery: clears once the order is delivered or failed.
      supabaseAdmin.from('order_sla_events').select('order_id, orders!inner(status)').eq('action', 'overdue_alert').eq('orders.status', 'out_for_delivery').limit(500),
      supabaseAdmin.from('order_sla_events').select('id', { count: 'exact', head: true }).eq('action', 'would_cancel').gte('created_at', since),
    ]);
    return { slaOverdue: overdue.error ? 0 : (overdue.data ?? []).length, slaWouldCancel: would.error ? 0 : would.count ?? 0 };
  } catch {
    return { slaOverdue: 0, slaWouldCancel: 0 };
  }
}

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const [{ data, error }, { count: pendingStoreUpdates, error: changesError }, sla, refundsAwaitingApproval] = await Promise.all([
      supabaseAdmin.rpc('admin_attention_counts', { p_stuck_minutes: ATTENTION_THRESHOLD_MINUTES }),
      supabaseAdmin.from('store_profile_change_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      slaCounts(),
      // Best-effort like the SLA counts: 0 until the migration is applied.
      countRefundsAwaitingApproval().catch(() => 0),
    ]);
    if (error) throw error;
    if (changesError) throw changesError;
    const counts = { ...(data ?? {}), pendingStoreUpdates: pendingStoreUpdates ?? 0, refundsAwaitingApproval, ...sla } as Record<string, number>;
    const items: AttentionItem[] = ITEMS.map((item) => ({ ...item, count: Number(counts[item.key] ?? 0) }));
    return NextResponse.json({ items, total: items.reduce((sum, item) => sum + item.count, 0) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'Could not load alerts.' }, { status: 500 });
  }
}

// Products awaiting a founder decision, split into two groups the Approvals
// screen's Products tab renders separately:
//  - pending: brand-new partner products (approval_status='pending') — invisible
//    to customers until approved (backend's POST/PATCH /partner/products).
//  - imageChanges: live products with a partner-submitted photo waiting review
//    (products.pending_image_url not null) — still showing their old image_url.
//  - edits: live products with a partner name/price edit waiting review
//    (products.pending_changes not null, migration 115) — still showing the
//    approved name and prices. A rejected product the partner edits is back
//    in `pending` (save_catalogue_product resets it).
// Service-role read, same rationale as every other app/api/approvals/* route
// (no admin login flow yet). Reuses PRODUCT_SELECT/mapRowToProduct so the tab
// gets the same Product shape Inventory already renders.
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { productColumns, mapRowToProduct, type ProductRow } from '@/lib/supabase/products';
import { withQuickTabScope } from '@/lib/supabase/quickTabScope';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const [pendingRes, imageRes, editsRes] = await Promise.all([
      withQuickTabScope(scoped => supabaseAdmin.from('products').select(productColumns(scoped)).eq('approval_status', 'pending').order('name')),
      withQuickTabScope(scoped => supabaseAdmin.from('products').select(productColumns(scoped)).not('pending_image_url', 'is', null).order('name')),
      withQuickTabScope(scoped => supabaseAdmin.from('products').select(productColumns(scoped)).not('pending_changes', 'is', null).order('pending_changes_at')),
    ]);
    if (pendingRes.error) throw pendingRes.error;
    if (imageRes.error) throw imageRes.error;
    if (editsRes.error) throw editsRes.error;

    // Catalogue-site extras (queued photos after the cover, who added it).
    // Read apart from productColumns so the rest of admin works before that
    // migration (20261221100000) is applied; a failed read just shows none.
    const pending = (pendingRes.data as unknown as ProductRow[]).map(mapRowToProduct);
    const imageChanges = (imageRes.data as unknown as ProductRow[]).map(mapRowToProduct);
    const ids = [...pending, ...imageChanges].map(p => p.id);
    const { data: extras } = ids.length
      ? await supabaseAdmin.from('products').select('id, pending_extra_image_urls, submitted_by').in('id', ids)
      : { data: [] };
    const extraById = new Map((extras ?? []).map(row => [row.id as string, row as { pending_extra_image_urls: string[] | null; submitted_by: string | null }]));
    for (const product of [...pending, ...imageChanges]) {
      const row = extraById.get(product.id);
      product.pendingExtraImageUrls = row?.pending_extra_image_urls ?? null;
      product.submittedBy = row?.submitted_by ?? null;
    }

    return NextResponse.json({
      pending,
      imageChanges,
      edits: (editsRes.data as unknown as ProductRow[]).map(mapRowToProduct),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not load product approvals.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

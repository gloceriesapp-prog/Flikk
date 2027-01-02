// Approve/reject a partner-submitted photo sitting in products.pending_image_url
// (partner app uploads a new photo; the product stays live on its OLD image_url
// until a founder decides here). Separate from the approval route next door
// (that flips approval_status for brand-new products) — this only ever touches
// the image columns (cover, plus the queued extra photos from apps/catalogue). Approving promotes pending_image_url onto image_url;
// rejecting just drops it. Like every admin API route, it calls
// requireAdmin() itself (lib/auth/requireAdmin.ts).
import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;

  try {
    const { action } = (await request.json()) as { action: 'approve' | 'reject' };
    if (action !== 'approve' && action !== 'reject') throw new Error("action must be 'approve' or 'reject'.");

    if (action === 'reject') {
      const { data, error } = await supabaseAdmin
        .from('products')
        .update({ pending_image_url: null })
        .eq('id', id)
        .select('id')
        .single();
      if (error || !data) throw new Error('Could not find that product.');
      // Queued catalogue-site extras go with the cover. Best effort: the
      // column is missing until migration 20261221100000 is applied.
      await supabaseAdmin.from('products').update({ pending_extra_image_urls: null }).eq('id', id).not('pending_extra_image_urls', 'is', null);
      return NextResponse.json({ ok: true });
    }

    // approve — promote the pending photo onto the live image_url, then clear it.
    const { data: current, error: readError } = await supabaseAdmin
      .from('products')
      // '*' rather than naming pending_extra_image_urls: still works before
      // migration 20261221100000 adds that column.
      .select('*')
      .eq('id', id)
      .single<{ pending_image_url: string | null; pending_extra_image_urls?: string[] | null }>();
    if (readError || !current) throw new Error('Could not find that product.');
    if (!current.pending_image_url) {
      return NextResponse.json({ error: 'No pending image to approve.' }, { status: 400 });
    }

    const { error: updateError } = await supabaseAdmin
      .from('products')
      // A catalogue-site photo set also queues the photos after the cover
      // (pending_extra_image_urls); a partner photo swap leaves extras alone.
      .update({
        image_url: current.pending_image_url,
        pending_image_url: null,
        // The old photo's tint, premium copy and original do not belong to the new one.
        ...('bg_color' in current ? { bg_color: '#F6FAF0' } : {}),
        ...('premium_image_url' in current ? { premium_image_url: null } : {}),
        ...('original_image_url' in current ? { original_image_url: null } : {}),
        ...(current.pending_extra_image_urls ? { extra_image_urls: current.pending_extra_image_urls, pending_extra_image_urls: null } : {}),
      })
      .eq('id', id);
    if (updateError) throw updateError;

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not review this image.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

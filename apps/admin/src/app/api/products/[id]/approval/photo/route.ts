import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';

// Photos in review: a new listing's own gallery, or with ?queue=pending the
// photos a store queued for a live product (pending_image_url and its extras).
type Context = { params: Promise<{ id: string }> };

async function readPhoto(request: Request, { params }: Context) {
  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const indexParam = query.get('index') ?? '';
  const queued = query.get('queue') === 'pending';
  if (!/^\d{1,2}$/.test(indexParam)) return null;
  const index = Number(indexParam);
  // '*' so it still works before migration 20261221100000 adds pending_extra_image_urls.
  const { data, error } = await supabaseAdmin.from('products').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data || (!queued && data.approval_status !== 'pending')) return null;
  const cover: string | null = queued ? data.pending_image_url : data.image_url;
  // Null = no queued gallery: approving then leaves the live extras alone.
  const extras: string[] | null = queued ? data.pending_extra_image_urls ?? null : data.extra_image_urls;
  const url = index === 0 ? cover : extras?.[index - 1];
  return url ? { id, index, url, extras, cover, queued } : null;
}

function photoError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

async function readyProductAsset(url: string) {
  const { data, error } = await supabaseAdmin.from('media_assets').select('object_key, source_url, has_alpha')
    .eq('public_url', url).eq('purpose', 'products').eq('status', 'ready')
    .eq('provider', 'r2').eq('visibility', 'public').maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET(request: Request, context: Context) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const photo = await readPhoto(request, context);
    if (!photo) return photoError('Photo no longer in review.', 404);
    let url = photo.url;
    let asset = await readyProductAsset(url);
    // Re-fitting starts from the untouched upload when one was kept, unless the
    // background is already removed (the upload would bring it back).
    if (asset?.source_url && !asset.has_alpha && new URL(request.url).searchParams.has('original')) {
      const original = await readyProductAsset(asset.source_url);
      if (original) { url = asset.source_url; asset = original; }
    }
    const base = process.env.R2_PUBLIC_BASE_URL?.replace(/\/+$/, '');
    // Only fetch a registered object from the configured image CDN. Never
    // follow a redirect or fetch a URL supplied by a product editor.
    if (!base?.startsWith('https://') || !asset || url !== `${base}/${asset.object_key}`) {
      return photoError('This photo cannot be downloaded here. Open View to save the original.', 404);
    }
    const source = await fetch(url, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (!source.ok || !source.body || source.headers.get('content-type')?.split(';')[0] !== 'image/webp') {
      return photoError('Could not retrieve the photo. Please try again.', 502);
    }
    return new Response(source.body, { headers: {
      'Content-Type': 'image/webp',
      'Content-Disposition': `attachment; filename="product-photo-${photo.index + 1}.webp"`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    } });
  } catch {
    return photoError('Could not download the photo. Please try again.', 502);
  }
}

export async function PATCH(request: Request, context: Context) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  try {
    const photo = await readPhoto(request, context);
    const body = await request.json().catch(() => null);
    if (!photo || photo.url !== body?.previousUrl) return photoError('The gallery changed. Refresh and try again.', 409);
    const replacement = body?.url;
    if (typeof replacement !== 'string' || replacement.length > 2048 || !await readyProductAsset(replacement)) {
      return photoError('Upload a product photo before replacing this image.', 400);
    }
    if ([photo.cover, ...(photo.extras ?? [])].includes(replacement)) {
      return photoError('This photo is already in the gallery.', 400);
    }
    const [coverColumn, extrasColumn] = photo.queued ? ['pending_image_url', 'pending_extra_image_urls'] : ['image_url', 'extra_image_urls'];
    const extras = photo.extras?.map((url, i) => i + 1 === photo.index ? replacement : url);
    // The old photo's tint goes back to the column default (bg_color is NOT NULL).
    const changes = photo.index > 0 ? { [extrasColumn]: extras }
      : photo.queued ? { [coverColumn]: replacement } : { [coverColumn]: replacement, bg_color: '#F6FAF0' };

    // Compare the stored gallery so concurrent edits cannot overwrite a
    // newer replacement or apply to a listing that has left the review queue.
    let update = supabaseAdmin.from('products').update(changes).eq('id', photo.id);
    if (!photo.queued) update = update.eq('approval_status', 'pending');
    if (photo.extras) update = update.eq(extrasColumn, '{' + photo.extras.map((url) => JSON.stringify(url)).join(',') + '}');
    const { data, error } = await (photo.cover ? update.eq(coverColumn, photo.cover) : update.is(coverColumn, null))
      .select('id').maybeSingle();
    if (error) throw error;
    if (!data) return photoError('The gallery changed. Refresh and try again.', 409);
    return NextResponse.json({ ok: true });
  } catch {
    return photoError('Could not replace the photo. Please try again.', 500);
  }
}

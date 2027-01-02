import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { safeProductPhotoUrl } from '@/features/image-processing/gemini/sourcePhoto';
import { GEMINI_UPLOAD_BYTES } from '@/features/image-processing/gemini/types';

// Read-only, authenticated source download. ?productId resolves to the saved main
// photo; ?url (fitting photos in Edit product, unsaved ones included) must be a
// registered product photo. Neither can become an arbitrary URL proxy.
async function registeredPhoto(url: string) {
  const { data, error } = await supabaseAdmin.from('media_assets').select('public_url, source_url, has_alpha')
    .eq('public_url', url).eq('purpose', 'products').eq('status', 'ready').eq('visibility', 'public').maybeSingle();
  if (error) throw error;
  // The untouched upload is sharper, but would bring back a removed background.
  return data ? { image_url: data.has_alpha ? data.public_url : data.source_url ?? data.public_url } : null;
}

// The saved cover, or the untouched upload behind it when one is registered:
// there the logo is still full size and in its corner.
async function savedCover(id: string) {
  const cover = await supabaseAdmin.from('products').select('image_url').eq('id', id).maybeSingle();
  if (cover.error || !cover.data?.image_url) return cover;
  const original = await registeredPhoto(cover.data.image_url).catch(() => null);
  return { data: original ?? cover.data, error: null };
}

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const query = new URL(request.url).searchParams;
  const url = query.get('url'), id = query.get('productId') ?? '';
  if (!url && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Choose a valid product.' }, { status: 400 });
  }
  const { data, error } = url
    ? await registeredPhoto(url).then(data => ({ data, error: null }), error => ({ data: null, error }))
    : await savedCover(id);
  if (error) return NextResponse.json({ error: 'Could not load the saved photo.' }, { status: 503 });
  const source = data?.image_url && safeProductPhotoUrl(data.image_url, process.env.R2_PUBLIC_BASE_URL);
  if (!source) return NextResponse.json({ error: 'This photo cannot be opened here. Upload the original photo instead.' }, { status: 400 });
  try {
    const response = await fetch(source, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    const type = response.headers.get('content-type')?.split(';')[0];
    if (!response.ok || !response.body || !['image/jpeg', 'image/png', 'image/webp'].includes(type ?? '')) throw new Error('Invalid photo');
    const reader = response.body.getReader(), chunks: Uint8Array[] = [];
    let length = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > GEMINI_UPLOAD_BYTES) throw new Error('Photo too large');
        chunks.push(value);
      }
    } finally { await reader.cancel(); }
    if (!length) throw new Error('Empty photo');
    return new Response(Buffer.concat(chunks), { headers: { 'Content-Type': type!, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch {
    return NextResponse.json({ error: 'Could not download the saved photo. Try again or upload the original.' }, { status: 502 });
  }
}

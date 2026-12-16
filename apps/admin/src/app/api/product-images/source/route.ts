import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { safeProductPhotoUrl } from '@/features/image-processing/gemini/sourcePhoto';
import { GEMINI_UPLOAD_BYTES } from '@/features/image-processing/gemini/types';

// Read-only, authenticated source download. The ID resolves to the saved main
// photo on the server, so callers cannot turn this into an arbitrary URL proxy.
export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const id = new URL(request.url).searchParams.get('productId');
  if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: 'Choose a valid product.' }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin.from('products').select('image_url').eq('id', id).maybeSingle();
  if (error) return NextResponse.json({ error: 'Could not load the saved photo.' }, { status: 503 });
  const source = data?.image_url && safeProductPhotoUrl(data.image_url, process.env.R2_PUBLIC_BASE_URL);
  if (!source) return NextResponse.json({ error: 'Upload the original photo to clean this image.' }, { status: 400 });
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

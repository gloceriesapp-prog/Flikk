import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { storeProductPhoto } from '@/lib/images';

const MAX_BYTES = 8 * 1024 * 1024;

// The Edit screen's simple photo upload. One photo per request; the browser already shrinks camera shots before upload.
export async function POST(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024)
    return NextResponse.json({ error: 'Photo must be under 8MB.' }, { status: 413 });
  try {
    const file = (await request.formData()).get('file');
    if (!(file instanceof File) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > MAX_BYTES)
      return NextResponse.json({ error: 'Choose a JPG, PNG or WebP photo under 8MB.' }, { status: 400 });
    return NextResponse.json({ url: await storeProductPhoto(Buffer.from(await file.arrayBuffer())) });
  } catch (err) {
    console.error('Catalogue upload failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'The photo could not be uploaded. Try again.' }, { status: 500 });
  }
}

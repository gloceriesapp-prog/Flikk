// "Improve quality" for one product photo, before the admin crops it. Returns
// the 2x picture, or says why the chosen file should be used as it is.
// Optional: UPSCALE_URL (workers/upscale-server). Nothing is stored.
import sharp from 'sharp';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { improvePhoto } from '../../../../../../../packages/server-media/upscaleImage.cjs';

const MAX_BYTES = 4 * 1024 * 1024;

export async function GET() {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  // Without a server there is nothing to offer: the form hides the checkbox.
  if (!process.env.UPSCALE_URL) return NextResponse.json({ error: 'Not set up.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES + 100_000) return NextResponse.json({ error: 'Photo is too large.' }, { status: 413 });
  const file = (await request.formData().catch(() => null))?.get('file');
  if (!(file instanceof File) || file.size > MAX_BYTES) return NextResponse.json({ error: 'Choose a photo under 4 MB.' }, { status: 400 });
  const { bytes, upscale } = await improvePhoto(sharp, Buffer.from(await file.arrayBuffer()));
  if (upscale !== 'applied') return NextResponse.json({ upscale });
  try {
    const webp = await sharp(bytes, { limitInputPixels: 20_000_000 }).webp({ quality: 95, alphaQuality: 100 }).toBuffer();
    return new Response(new Uint8Array(webp), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ upscale: 'unavailable' });
  }
}

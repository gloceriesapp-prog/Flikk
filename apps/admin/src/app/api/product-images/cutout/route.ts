// Background removal for one product photo (edit page, upload toggle and the
// bulk action). Takes a photo already in our public image store, sends it to
// the rembg server (REMBG_URL, workers/rembg-server), places the cut-out on
// a centred 1000×1250 transparent frame and stores it as a NEW image. Nothing on the
// product changes here: the admin then chooses "Use cutout" or "Keep original".
// mode 'clean' skips rembg: it only takes a leftover rim off a saved cut-out.

import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { storePublicImage } from '@/features/media/publicImages';
import sharp from 'sharp';
import { isOwnProductImage } from '@/lib/ownImageUrl';
import { removeBackground } from '../../../../../../../packages/server-media/removeBackground.cjs';
import { frameProductCard } from '../../../../../../../packages/server-media/productCardFrame.cjs';
import { cleanEdges } from '../../../../../../../packages/server-media/cleanEdges.cjs';
import { refineCutout } from '../../../../../../../packages/server-media/refineCutout.cjs';
import { MediaError } from '../../../../../../../packages/server-media/policy.cjs';

// birefnet keeps clear bags and white packets that isnet cuts into. It is much
// slower on CPU, so the wait is long. REMBG_MODEL still overrides.
const CUTOUT_MODEL = 'birefnet-general';
const CUTOUT_TIMEOUT_MS = 180_000;

export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { sourceUrl?: unknown; mode?: unknown } | null;
  const clean = body?.mode === 'clean';
  const sourceUrl = typeof body?.sourceUrl === 'string' ? body.sourceUrl : '';
  // Only our own product photos: this route fetches the URL server-side.
  if (!isOwnProductImage(sourceUrl)) return NextResponse.json({ error: 'Choose a product photo from the image store.' }, { status: 400 });
  if (!clean && !process.env.REMBG_URL) return NextResponse.json({ error: 'Background removal is not set up (REMBG_URL).', code: 'REMBG_UNSET' }, { status: 503 });
  try {
    const source = await fetch(sourceUrl, { signal: AbortSignal.timeout(15_000) });
    if (!source.ok) return NextResponse.json({ error: 'Could not read that photo.' }, { status: 502 });
    const bytes = Buffer.from(await source.arrayBuffer());
    if (clean) {
      const cleaned = await cleanEdges(sharp, bytes);
      if (!cleaned) return NextResponse.json({ error: 'No leftover edge found on this photo. Nothing was changed.' }, { status: 422 });
      return NextResponse.json({ url: (await storePublicImage({ folder: 'products', bytes: cleaned })).url, sourceUrl });
    }
    const cutout = await removeBackground(bytes, { model: process.env.REMBG_MODEL ?? CUTOUT_MODEL, timeoutMs: CUTOUT_TIMEOUT_MS });
    if (!cutout) return NextResponse.json({ error: 'Background removal failed for this photo. The original is unchanged.' }, { status: 502 });
    // A tidier outline when it can be done safely; otherwise rembg's own cut-out.
    const refined = await refineCutout(sharp, bytes, cutout).catch(() => null);
    // Small photos are enlarged at most 2x, so they stay sharp.
    const placed = await frameProductCard(sharp, refined ?? cutout, { maxScale: 2 });
    if (!placed) return NextResponse.json({ error: 'Background removal left nothing of the product. The original is unchanged.' }, { status: 502 });
    const asset = await storePublicImage({ folder: 'products', bytes: refined ? placed : (await cleanEdges(sharp, placed).catch(() => null)) ?? placed });
    return NextResponse.json({ url: asset.url, sourceUrl });
  } catch (err) {
    if (err instanceof MediaError) return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    return NextResponse.json({ error: 'Background removal failed for this photo. The original is unchanged.' }, { status: 502 });
  }
}

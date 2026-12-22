// Swap a product's cover photo for its cut-out ("Use cutout"), or back to the
// photo from before background removal ("Use original"). The database trigger
// sets image_has_alpha from the new photo; the old one is kept in
// original_image_url so the switch can always be undone.

import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/requireAdmin';
import { isOwnProductImage } from '@/lib/ownImageUrl';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, ctx: RouteContext<'/api/products/[id]/image'>) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Invalid product ID.' }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { imageUrl?: unknown; originalImageUrl?: unknown } | null;
  const imageUrl = body?.imageUrl;
  const original = body?.originalImageUrl ?? null;
  if (typeof imageUrl !== 'string' || !isOwnProductImage(imageUrl) || (original !== null && (typeof original !== 'string' || !isOwnProductImage(original))))
    return NextResponse.json({ error: 'Send photos from the image store.' }, { status: 400 });
  const { data, error } = await supabaseAdmin.from('products')
    .update({ image_url: imageUrl, original_image_url: original })
    .eq('id', id).select('id, image_url, image_has_alpha, original_image_url').maybeSingle();
  if (error || !data) return NextResponse.json({ error: 'Could not change the photo. Please try again.' }, { status: 500 });
  return NextResponse.json({ imageUrl: data.image_url, imageHasAlpha: data.image_has_alpha, originalImageUrl: data.original_image_url });
}

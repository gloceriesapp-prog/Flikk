import { requireAdmin } from '@/lib/auth/requireAdmin';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { productPhotoSource } from '../../../../../../../packages/product-form/src/server/photoSource';

export async function GET(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  return productPhotoSource(supabaseAdmin, request);
}

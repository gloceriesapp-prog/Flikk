import { requireAdmin } from '@/lib/auth/requireAdmin';
import { storePublicImage } from '@/features/media/publicImages';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { handleUpload } from '../../../../../../packages/product-form/src/server/upload';

// Public media bytes live in R2; Supabase keeps the asset record.
export async function POST(request: Request) {
  const { denied } = await requireAdmin();
  if (denied) return denied;
  return handleUpload(request, supabaseAdmin, storePublicImage);
}

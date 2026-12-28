import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { productPhotoSource } from '../../../../../../../packages/product-form/src/server/photoSource';

export async function GET(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  return productPhotoSource(db, request);
}

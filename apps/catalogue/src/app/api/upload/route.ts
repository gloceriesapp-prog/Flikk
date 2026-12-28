// Photo upload for the shared Add product form: the same processing as admin's,
// limited to product photos.
import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { publicImageStore } from '../../../../../../packages/product-form/src/server/publicImages';
import { handleUpload } from '../../../../../../packages/product-form/src/server/upload';

export async function POST(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  return handleUpload(request, db, publicImageStore(db), ['products']);
}

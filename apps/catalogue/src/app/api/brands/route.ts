import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { listBrands } from '../../../../../../packages/product-form/src/server/lists';

// Editors pick a brand; adding one stays in admin.
export async function GET() {
  const { denied } = await requireEditor();
  if (denied) return denied;
  return listBrands(db);
}

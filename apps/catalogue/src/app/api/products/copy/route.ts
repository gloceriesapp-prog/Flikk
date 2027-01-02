import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { searchCopySources } from '../../../../../../../packages/product-form/src/server/lists';

export async function GET(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  return searchCopySources(db, request);
}

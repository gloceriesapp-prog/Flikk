import { requireEditor } from '@/lib/auth';
import { db } from '@/lib/supabase';
import { searchCatalogueItems } from '../../../../../../../packages/product-form/src/server/lists';

export async function GET(request: Request) {
  const { denied } = await requireEditor();
  if (denied) return denied;
  return searchCatalogueItems(db, request);
}

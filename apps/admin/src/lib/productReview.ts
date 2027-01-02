// Approve or reject one pending product. The database function checks it again
// and records who decided and when (migration 20261230180000). Server only.
import { supabaseAdmin } from '@/lib/supabase/admin';

/** null when done; otherwise why the product was left as it was. */
export async function reviewProduct(id: string, approve: boolean, reason: string | null, actor: string): Promise<string | null> {
  const { data, error } = await supabaseAdmin.rpc('review_product', { p_product: id, p_approve: approve, p_reason: reason, p_actor: actor });
  if (error) {
    throw new Error(error.code === 'PGRST202'
      ? 'Approvals need the latest database update (migration 20261230180000).'
      : 'Could not update this product. Please retry.');
  }
  return (data as string | null) ?? null;
}

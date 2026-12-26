// One place that writes admin_audit_log. It throws when the row cannot be
// written, so callers do not reveal or export anything unrecorded.
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function recordAdminAudit(actor: { email: string }, action: string, targetType: string, targetId: string | null = null, details: Record<string, unknown> = {}): Promise<void> {
  const { error } = await supabaseAdmin.from('admin_audit_log').insert({ actor: actor.email, action, target_type: targetType, target_id: targetId, details });
  if (error) throw new Error('Could not record this in the audit log. Nothing was done; try again.');
}

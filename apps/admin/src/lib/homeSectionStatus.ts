// What a customer sees for one home_sections row right now, with the fix when
// it is not showing. Mirrors the app: a section with nothing to list is skipped.
export type SectionStatus = { label: string; tone: 'live' | 'off' | 'warn'; hint?: string };

interface StatusRow {
  enabled: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  is_custom?: boolean;
  pinned_only?: boolean;
  source_category_id?: string | null;
  product_ids: string[];
}

// inStock: ids of products customers can buy now (undefined while loading).
export function sectionStatus(s: StatusRow, inStock?: Set<string>, now = Date.now()): SectionStatus {
  if (!s.enabled) return { label: 'Hidden', tone: 'off', hint: 'Switched off. Turn on “Show on Home” and save.' };
  if (s.starts_at && Date.parse(s.starts_at) > now) return { label: 'Scheduled', tone: 'off', hint: `Starts ${s.starts_at.replace('T', ' ')} IST.` };
  if (s.ends_at && Date.parse(s.ends_at) <= now) return { label: 'Ended', tone: 'off', hint: 'Its “Hide after” time has passed.' };
  if ((s.is_custom || s.pinned_only) && !s.source_category_id && s.product_ids.length === 0)
    return { label: 'Not showing', tone: 'warn', hint: 'No products yet. Open it, pick products or choose a category, then save.' };
  if ((s.is_custom || s.pinned_only) && !s.source_category_id && inStock && !s.product_ids.some((id) => inStock.has(id)))
    return { label: 'Not showing', tone: 'warn', hint: 'Every picked product is out of stock. Pick in-stock products or choose a category.' };
  return { label: 'Live', tone: 'live' };
}

export const STATUS_CLASS: Record<SectionStatus['tone'], string> = {
  live: 'bg-emerald-50 text-emerald-700',
  off: 'bg-slate-100 text-slate-600',
  warn: 'bg-amber-50 text-amber-800',
};

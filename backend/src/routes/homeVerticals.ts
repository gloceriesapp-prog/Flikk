// GET /home/verticals — single backend-driven configuration for Home verticals
// (Glo Now, Meat & Seafood, Pooja & Flowers, Pre order, Send): tile order,
// colours, hero copy, category/search flags, active hours, SLA badge and
// bottom-nav tabs.
//
// Reads an optional JSON override from app_content.copy['home.verticals']
// (no migration required) and merges it over DEFAULT_VERTICALS so partial
// overrides are always safe and invalid payloads degrade to shipped defaults.
import { Router } from 'express';
import {
  DEFAULT_VERTICALS,
  VERTICALS_COPY_KEY,
  normalizeVerticals,
  type VerticalConfig,
  type VerticalHours,
} from '../../../packages/home-content/verticals.js';
import { supabase } from '../db/supabase.js';
import { DEFAULT_ORDERING_HOURS, parseOrderingHours } from '../lib/orderingHours.js';

export const homeVerticalsRouter = Router();

export function resolveVerticalsPayload(
  copy: unknown,
  settingsRow: { ordering_opens_minute?: unknown; ordering_closes_minute?: unknown } | null,
): { verticals: VerticalConfig[]; platformHours: VerticalHours } {
  const raw =
    copy && typeof copy === 'object' && !Array.isArray(copy)
      ? (copy as Record<string, unknown>)[VERTICALS_COPY_KEY]
      : undefined;
  const verticals = raw === undefined ? normalizeVerticals(DEFAULT_VERTICALS) : normalizeVerticals(raw);
  const platformHours = settingsRow
    ? parseOrderingHours(settingsRow.ordering_opens_minute, settingsRow.ordering_closes_minute)
    : DEFAULT_ORDERING_HOURS;
  return { verticals, platformHours };
}

homeVerticalsRouter.get('/', async (_req, res, next) => {
  try {
    const [content, settings] = await Promise.all([
      supabase.from('app_content').select('copy').eq('id', true).maybeSingle(),
      supabase.from('delivery_settings').select('ordering_opens_minute, ordering_closes_minute').limit(1).maybeSingle(),
    ]);
    const copy = content.error ? null : (content.data?.copy ?? null);
    const settingsRow = settings.error
      ? null
      : (settings.data as { ordering_opens_minute?: unknown; ordering_closes_minute?: unknown } | null);
    res.set('Cache-Control', 'public, max-age=60');
    res.json(resolveVerticalsPayload(copy, settingsRow));
  } catch (err) {
    next(err);
  }
});

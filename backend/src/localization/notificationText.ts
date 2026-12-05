import { supabase } from '../db/supabase.js';
import { isLocale, type Locale } from '../../../packages/localization/config.cjs';
import { renderMessage, sourceKey } from '../../../packages/localization/engine.cjs';
import { NOTIFICATION_SOURCES } from '../../../packages/localization/notifications.cjs';

interface NotificationText {
  title: string;
  body: string;
  event?: string;
}
export interface PublishedText {
  entity_id: string;
  locale: string;
  source: Record<string, string>;
  translated: Record<string, string>;
}
export function notificationText(
  row: NotificationText,
  locale: Locale,
  published: PublishedText[] = [],
) {
  const event =
    row.event ??
    Object.keys(NOTIFICATION_SOURCES).find((key) => {
      const source = NOTIFICATION_SOURCES[key];
      return source?.title === row.title && source?.body === row.body;
    });
  const custom = published.find((t) => t.entity_id === event && t.locale === locale);
  const text = (field: 'title' | 'body') => {
    const source = row[field];
    // Only exact reviewed sources, including admin announcements, may override.
    if (locale !== 'en' && custom?.source[field] === source && custom.translated[field]?.trim())
      return custom.translated[field];
    const key = sourceKey(source);
    return key ? renderMessage(locale, key, {}, source) : source;
  };
  return { title: text('title'), body: text('body') };
}
// At most two reads per claimed batch; no per-device or per-card localization.
// Old schemas and temporary translation outages must not suppress order updates.
export async function notificationLanguages(customerIds: string[]) {
  const locales = new Map<string, Locale>();
  let published: PublishedText[] = [];
  try {
    const { data, error } = await supabase
      .from('customer_language_preferences')
      .select('customer_id,locale')
      .in('customer_id', [...new Set(customerIds)]);
    if (error) return { locales, published };
    for (const row of data ?? [])
      if (isLocale(row.locale)) locales.set(row.customer_id, row.locale);
    const active = [...new Set(locales.values())].filter((code) => code !== 'en');
    if (active.length) {
      const { data: rows, error: translationsError } = await supabase
        .from('localization_translations')
        .select('entity_id,locale,source,translated')
        .eq('entity', 'notification')
        .eq('status', 'published')
        .in('locale', active)
        .limit(1000);
      if (!translationsError) published = rows ?? [];
    }
  } catch {
    /* English notification delivery remains available. */
  }
  return { locales, published };
}

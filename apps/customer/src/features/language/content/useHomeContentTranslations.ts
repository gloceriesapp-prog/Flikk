import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  homeContentSources,
  localizeHomeContent,
} from '../../../../../../packages/localization/homeContent.cjs';
import type { HomeContentRecord } from '../../../screens/home/content/contracts';
import { useLocale } from '../store';
import { contentRevision, contentText, requestContent, subscribeContent } from './cache';
export function useHomeContentTranslations(records: HomeContentRecord[] | undefined) {
  const locale = useLocale();
  const sources = useMemo(() => homeContentSources(records ?? []), [records]);
  // One subscription for a Home document set, never a network query per tile.
  const snapshot = () =>
    sources.map((row) => contentRevision(locale, 'home_content', row.id)).join(',');
  const version = useSyncExternalStore(
    (listener) => {
      const stop = sources.map((row) => subscribeContent(locale, 'home_content', row.id, listener));
      return () => stop.forEach((fn) => fn());
    },
    snapshot,
    snapshot,
  );
  useEffect(
    () =>
      requestContent(
        locale,
        sources.map((row) => ({ entity: 'home_content', entityId: row.id })),
      ),
    [locale, sources],
  );
  // Cache publication changes require recomputing even when source records stay identical.
  return useMemo(
    () =>
      !records || locale === 'en' || !version
        ? records
        : localizeHomeContent(records, (id, field, source) =>
            contentText(locale, 'home_content', id, field, source),
          ),
    [records, locale, version],
  );
}

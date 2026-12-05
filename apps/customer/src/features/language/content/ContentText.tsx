import { Text } from 'react-native';
import { useEffect, useSyncExternalStore } from 'react';
import { type TextProps } from 'react-native';
import type { Entity } from '../../../../../../packages/localization/config.cjs';
import { useLocale } from '../store';
import { contentText, requestContent, subscribeContent } from './cache';
export function useContentText(
  entity: Exclude<Entity, 'ui'>,
  entityId: string,
  field: string,
  source: string,
): string {
  const locale = useLocale();
  const value = useSyncExternalStore(
    (listener) => subscribeContent(locale, entity, entityId, listener),
    () => contentText(locale, entity, entityId, field, source),
    () => source,
  );
  useEffect(
    () => requestContent(locale, [{ entity, entityId }]),
    [locale, entity, entityId, source],
  );
  return value;
}
export function ContentText({
  entity,
  entityId,
  field,
  source,
  ...props
}: TextProps & { entity: Exclude<Entity, 'ui'>; entityId: string; field: string; source: string }) {
  const value = useContentText(entity, entityId, field, source);
  return <Text {...props}>{value}</Text>;
}

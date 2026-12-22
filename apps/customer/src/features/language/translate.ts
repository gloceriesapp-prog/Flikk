import {
  renderMessage,
  sourceKey,
  type MessageValues,
  type MessageOverride,
} from '../../../../../packages/localization/engine.cjs';
import type { Locale } from '../../../../../packages/localization/config.cjs';
import { useLanguageStore } from './store';
export { useLocale } from './store';
const overrides: Partial<Record<Locale, Record<string, MessageOverride>>> = {};
export function installUiTranslations(
  locale: Locale,
  messages: Record<string, MessageOverride>,
  fromCache = false,
) {
  if (fromCache && overrides[locale]) return;
  if (JSON.stringify(overrides[locale]) !== JSON.stringify(messages)) {
    overrides[locale] = messages;
    useLanguageStore.getState().bumpUiRevision();
  }
}
export function translateUI(key: string, values?: MessageValues, fallback = ''): string {
  const locale = useLanguageStore.getState().locale;
  return renderMessage(locale, key, values, fallback, overrides[locale]);
}
// Explicitly for trusted UI copy/admin labels, never customer names or addresses.
export function translateCopy(source: string): string {
  const key = sourceKey(source);
  return key ? translateUI(key, {}, source) : source;
}

// React render subscription; changing language never remounts navigation.
export function useLanguageRender() {
  return useLanguageStore((state) => `${state.locale}:${state.uiRevision}`);
}

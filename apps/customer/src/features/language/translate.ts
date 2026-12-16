import {
  renderMessage,
  sourceKey,
  type MessageValues,
} from '../../../../../packages/localization/engine.cjs';
import { useLanguageStore } from './store';
export { useLocale } from './store';
// Language changes only product titles (content/ContentText). App copy stays
// English in every language so layout, wrapping and text size never shift.
export function translateUI(key: string, values?: MessageValues, fallback = ''): string {
  return renderMessage('en', key, values, fallback);
}
// Explicitly for trusted UI copy/admin labels, never customer names or addresses.
export function translateCopy(source: string): string {
  const key = sourceKey(source);
  return key ? translateUI(key, {}, source) : source;
}

// React render subscription; changing language never remounts navigation.
export function useLanguageRender() {
  return useLanguageStore((state) => state.locale);
}

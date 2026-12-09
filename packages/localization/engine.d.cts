import type { Locale } from './config.cjs';
export type MessageValues = Record<string, string | number | boolean | null | undefined>;
export interface MessageOverride {
  source: string;
  text: string;
}
export function renderMessage(
  locale: Locale,
  key: string,
  values?: MessageValues,
  fallback?: string,
  overrides?: Record<string, MessageOverride>,
): string;
export function sourceKey(source: string): string | undefined;
export const ENGLISH_MESSAGES: Record<string, string>;

export const BUNDLED_MESSAGES: Record<Locale, Record<string, string>>;

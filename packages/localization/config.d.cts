export type Locale = 'en' | 'kn' | 'tcy' | 'hi';
export type Entity =
  'product' | 'category' | 'section' | 'product_option' | 'ui' | 'notification' | 'home_content' | 'store' | 'home_tab';
export interface TranslationInput {
  entity: Entity;
  entityId: string;
  locale: Exclude<Locale, 'en'>;
  source: Record<string, string>;
  text: Record<string, string>;
  status: 'draft' | 'published';
  nativeReviewed: boolean;
  expectedRevision: number;
  synonyms: string[];
}
export const LOCALES: readonly { code: Locale; name: string; nativeName: string; script: string }[];
export function isLocale(value: unknown): value is Locale;
export function localeFromHeader(value: unknown): Locale;
export const FIELDS: Readonly<Record<Entity, readonly string[]>>;
export function fieldsFor(entity: Entity): readonly string[];
export function placeholders(value: string): string[];
export function validateTranslation(value: unknown): TranslationInput;

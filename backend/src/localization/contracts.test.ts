import { describe, expect, it } from 'vitest';
import {
  FIELDS,
  fieldsFor,
  isLocale,
  localeFromHeader,
  validateTranslation,
} from '../../../packages/localization/config.cjs';
import {
  ENGLISH_MESSAGES,
  renderMessage,
  sourceKey,
} from '../../../packages/localization/engine.cjs';
import kn from '../../../packages/localization/locales/kn.json';
import hi from '../../../packages/localization/locales/hi.json';
const draft = () => ({
  entity: 'product',
  entityId: '00000000-0000-4000-8000-000000000001',
  locale: 'kn',
  source: { name: 'Mackerel' },
  text: { name: 'ಬಂಗುಡೆ' },
  status: 'draft',
  expectedRevision: 0,
});
describe('localization contracts', () => {
  it('has four stable locales and accepts regional language headers', () => {
    expect(['en', 'kn', 'tcy', 'hi'].every(isLocale)).toBe(true);
    expect(isLocale('ta')).toBe(false);
    expect(localeFromHeader('kn-IN, en;q=0.8')).toBe('kn');
    expect(localeFromHeader('invalid')).toBe('en');
  });
  it('rejects unsupported fields and prototype entity names', () => {
    for (const entity of ['__proto__', 'constructor', 'toString']) {
      expect(fieldsFor(entity as keyof typeof FIELDS)).toBeUndefined();
      expect(() => validateTranslation({ ...draft(), entity })).toThrow();
    }
    expect(() => validateTranslation({ ...draft(), text: { price: '1' } })).toThrow();
    expect(() => validateTranslation({ ...draft(), price: 1 })).toThrow();
  });
  it('preserves placeholders and rejects unexpected or empty translated values', () => {
    expect(() =>
      validateTranslation({
        ...draft(),
        entity: 'ui',
        source: { message: 'Only {count} left' },
        text: { message: 'ಉಳಿದಿವೆ' },
      }),
    ).toThrow();
    expect(() => validateTranslation({ ...draft(), text: { name: '' } })).toThrow();
    expect(
      validateTranslation({
        ...draft(),
        entity: 'ui',
        source: { message: 'Only {count} left' },
        text: { message: '{count} ಉಳಿದಿವೆ' },
      }).text.message,
    ).toContain('{count}');
  });
  it('does not publish unreviewed Tulu and validates revisions and synonyms', () => {
    expect(() => validateTranslation({ ...draft(), locale: 'tcy', status: 'published' })).toThrow(
      /Tulu/,
    );
    expect(
      validateTranslation({ ...draft(), locale: 'tcy', status: 'published', nativeReviewed: true })
        .nativeReviewed,
    ).toBe(true);
    expect(() => validateTranslation({ ...draft(), expectedRevision: -1 })).toThrow();
    expect(() => validateTranslation({ ...draft(), synonyms: Array(31).fill('fish') })).toThrow();
  });
  it('falls back to exact current English for missing and stale translations', () => {
    const key = sourceKey('Cart')!;
    expect(renderMessage('hi', key)).toBe('कार्ट');
    expect(renderMessage('tcy', key)).toBe('Cart');
    expect(renderMessage('kn', 'missing', {}, 'English source')).toBe('English source');
    expect(renderMessage('kn', key, {}, 'Changed source')).toBe('Changed source');
    expect(
      renderMessage('kn', key, {}, 'Cart', { [key]: { source: 'Old source', text: 'wrong' } }),
    ).not.toBe('wrong');
  });
  it('keeps interpolation values literal, including prices and product names', () => {
    const key = sourceKey('Remove {value1}')!;
    expect(renderMessage('hi', key, { value1: '₹42 {value2}' })).toBe('₹42 {value2} हटाएँ');
    expect(renderMessage('en', key, { value1: '₹42' })).toBe('Remove ₹42');
  });
  it('keeps every bundled translation attached to a source with identical placeholders', () => {
    for (const dict of [kn, hi])
      for (const [key, value] of Object.entries(dict)) {
        expect(ENGLISH_MESSAGES[key], key).toBeTypeOf('string');
        const tokens = (v: string) =>
          [...v.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((m) => m[1]).sort();
        expect(tokens(value), key).toEqual(tokens(ENGLISH_MESSAGES[key]!));
      }
  });
});

import { homeContentSources,localizeHomeContent } from '../../../packages/localization/homeContent.cjs';
it('localizes display copy without translating selectors, IDs, artwork or numeric values',()=>{
 const record={tabKey:'fresh',content:{tabTitle:'Fresh',sections:[{id:'vegetables',title:'Market Fresh',subtitle:'Picked today',buttonLabel:'Explore products',selection:{includeTerms:['tomato']},limit:12,imageUrl:'https://example.test/photo.webp',items:[{id:'local',title:'Local produce',description:'Village harvest',origin:'Udupi',selection:{productIds:['p1']}}]}]}};
 expect(homeContentSources([record]).map(row=>row.id)).toContain('fresh:section:vegetables:item:local');
 const translated=localizeHomeContent([record as never],(_id,_field,source)=>`translated ${source}`)[0]!;
 expect(translated.content.sections[0]!.title).toBe('translated Market Fresh');expect(translated.content.sections[0]!.selection).toBe(record.content.sections[0]!.selection);
 expect(translated.content.sections[0]!.id).toBe('vegetables');expect(translated.content.sections[0]!.limit).toBe(12);expect(translated.content.sections[0]!.imageUrl).toBe(record.content.sections[0]!.imageUrl);expect(record.content.tabTitle).toBe('Fresh');
});

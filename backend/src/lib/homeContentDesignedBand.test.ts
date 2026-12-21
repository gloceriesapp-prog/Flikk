import { describe, expect, it } from 'vitest';
import { createSection, DEFAULT_CONTENT, validateContent } from '../../../packages/home-content/index.js';
import { publicHomeContent } from './publicHomeContent.js';

const section = { ...createSection('products', 'nati-kori', 'Nati Kori'), style: 'band' as const,
  textColor: '#7A2E10', backgroundColor: '#FBE0C2', imageUrl: 'https://images.example.com/chicken.webp' };
const document = { ...DEFAULT_CONTENT.meat, sections: [section] };

describe('designed product bands', () => {
  it('round trips the design, artwork and exact product rules without changing old documents', () => {
    expect(validateContent(document)).toEqual(document);
    expect(validateContent(DEFAULT_CONTENT.meat)).toEqual(DEFAULT_CONTENT.meat);
    expect(validateContent({ ...document, sections: [{ ...section, style: 'plain' }] }).sections[0].style).toBe('plain');
  });
  it('rejects unsupported styles, malformed colours and unsafe artwork URLs', () => {
    for (const patch of [{ style: 'other' }, { textColor: 'red' }, { textColor: '#123' }, { backgroundColor: 'url(x)' }, { imageUrl: 'http://example.com/image.png' }, { kind: 'banner' }]) {
      expect(() => validateContent({ ...document, sections: [{ ...section, ...patch }] })).toThrow();
    }
  });
  it('keeps new fields outside legacy documents and reconstructs the same design for current clients', () => {
    const response = publicHomeContent(document);
    expect(response.sectionDesigns).toEqual({ 'nati-kori': { style: 'band', textColor: '#7A2E10' } });
    const legacy = response.content as typeof document;
    expect(legacy.sections[0]).not.toHaveProperty('style');
    expect(legacy.sections[0]).not.toHaveProperty('textColor');
    expect(validateContent({ ...legacy, sections: legacy.sections.map(s => ({ ...s, ...response.sectionDesigns?.[s.id] })) })).toEqual(document);
    expect(document.sections[0].style).toBe('band');
  });
  it('carries the View All button colour the same way, and rejects a bad one', () => {
    const coloured = { ...document, sections: [{ ...section, viewAllColor: '#0B3D5C' }] };
    expect(validateContent(coloured)).toEqual(coloured);
    expect(() => validateContent({ ...document, sections: [{ ...section, viewAllColor: 'blue' }] })).toThrow();
    const response = publicHomeContent(coloured);
    expect(response.sectionDesigns?.['nati-kori']?.viewAllColor).toBe('#0B3D5C');
    expect((response.content as typeof coloured).sections[0]).not.toHaveProperty('viewAllColor');
  });
});

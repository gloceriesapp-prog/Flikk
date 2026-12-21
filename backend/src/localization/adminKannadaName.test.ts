import { describe, expect, it } from 'vitest';
import { parseAliases, parseKannadaInput } from '@/lib/kannadaName';

describe('admin Kannada product name input', () => {
  it('accepts a Kannada title (brand may stay English) and normalises aliases', () => {
    expect(parseKannadaInput({ name: ' Nandini ಹಾಲು 500 ml ', aliases: ['Haalu', 'halu', 'haalu'], revision: 2 }))
      .toEqual({ name: 'Nandini ಹಾಲು 500 ml', aliases: ['haalu', 'halu'], revision: 2 });
    expect(parseAliases(' Haalu, halu ,, HAALU')).toEqual(['haalu', 'halu']);
  });

  it('refuses titles without Kannada script, bad aliases or a missing revision', () => {
    expect(parseKannadaInput({ name: 'Milk', aliases: [], revision: 0 })).toHaveProperty('error');
    expect(parseKannadaInput({ name: 'ಹಾಲು', aliases: ['x'], revision: 0 })).toHaveProperty('error');
    expect(parseKannadaInput({ name: 'ಹಾಲು', aliases: Array.from({ length: 31 }, (_, i) => `alias${i}`), revision: 0 })).toHaveProperty('error');
    expect(parseKannadaInput({ name: 'ಹಾಲು', aliases: [] })).toHaveProperty('error');
    expect(parseKannadaInput(null)).toHaveProperty('error');
  });
});

import { expect, it } from 'vitest';
import { createPremiumSections, DEFAULT_CONTENT, validateContent } from '../../../packages/home-content/index.js';
import { publicHomeContent } from './publicHomeContent.js';
it('transports themes outside legacy strict documents and reconstructs them losslessly', () => {
  const document = { ...DEFAULT_CONTENT.fresh, sections: createPremiumSections('fresh') };
  const response = publicHomeContent(document);
  const legacy = response.content as typeof document;
  expect(legacy.sections.every(s => !('style' in s) && !('bandTheme' in s))).toBe(true);
  const reconstructed = validateContent({ ...legacy, sections: legacy.sections.map(s => ({ ...s, ...response.sectionDesigns?.[s.id], ...(response.freshSectionPlacements?.[s.id] ? { freshPlacement: response.freshSectionPlacements[s.id] } : {}) })) });
  expect(reconstructed).toEqual(document);
  expect(response.sectionDesigns?.['veg-leafy-greens']?.bandTheme).toBe('leafy');
});

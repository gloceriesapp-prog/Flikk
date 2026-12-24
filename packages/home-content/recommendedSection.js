// Reserved curated shelf. The existing custom-section key contract supports
// its product pins without a database migration; Admin creates it on Save.
export const RECOMMENDED_SECTION_KEY = 'custom-recommended';
export const RECOMMENDED_SECTION_TITLE = 'Recommended for you';

export function withRecommendedSection(sections, create) {
  const saved = sections.find(section => section.key === RECOMMENDED_SECTION_KEY);
  return [saved ?? create(), ...sections.filter(section => section.key !== RECOMMENDED_SECTION_KEY)];
}

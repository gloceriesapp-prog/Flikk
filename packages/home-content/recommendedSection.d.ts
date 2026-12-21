export const RECOMMENDED_SECTION_KEY: 'custom-recommended';
export const RECOMMENDED_SECTION_TITLE: 'Recommended for you';
export function withRecommendedSection<T extends { key: string }>(sections: T[], create: () => T): T[];

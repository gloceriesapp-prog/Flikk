import type { FreshTabs, FreshTabImages, FreshPlacement, CategoryCardStyle, BandTheme } from '../../../packages/home-content/index.js';

/** Older installed clients reject unknown fields inside version-1 documents. */
export function publicHomeContent(value: unknown): {
  content: unknown;
  sectionDesigns?: Record<string, { style?: 'plain' | 'band'; bandTheme?: BandTheme; textColor?: string; viewAllColor?: string }>;
  freshTabs?: FreshTabs;
  freshTabImages?: FreshTabImages;
  freshSectionPlacements?: Record<string, FreshPlacement>;
  headerImageUrl?: string;
  productImagesHiddenSectionIds?: string[];
  categoryCardStyles?: Record<string, CategoryCardStyle>;
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { content: value };
  const { headerImageUrl, freshTabs, freshTabImages, ...content } = value as Record<string, unknown>;
  const productImagesHiddenSectionIds: string[] = [];
  const freshSectionPlacements = new Map<string, FreshPlacement>();
  const sectionDesigns: Record<string, { style?: 'plain' | 'band'; bandTheme?: BandTheme; textColor?: string; viewAllColor?: string }> = {};
  const categoryCardStyles = new Map<string, CategoryCardStyle>();
  if (Array.isArray(content.sections)) {
    content.sections = content.sections.map((section: unknown) => {
      if (!section || typeof section !== 'object' || Array.isArray(section)) return section;
      const { style, bandTheme, textColor, viewAllColor, showProductImages, categoryCardStyle, freshPlacement, ...legacySection } = section as Record<string, unknown>;
      if (legacySection.kind === 'hero' && typeof legacySection.id === 'string' && showProductImages === false) {
        productImagesHiddenSectionIds.push(legacySection.id);
      }
      if (legacySection.kind === 'categories' && typeof legacySection.id === 'string' &&
          (categoryCardStyle === 'standard' || categoryCardStyle === 'photo')) {
        categoryCardStyles.set(legacySection.id, categoryCardStyle);
      }
      if (typeof legacySection.id === 'string' && ['intro', 'everyday', 'fruits', 'village', 'both'].includes(freshPlacement as string)) {
        freshSectionPlacements.set(legacySection.id, freshPlacement as FreshPlacement);
      }
      if (legacySection.kind === 'products' && typeof legacySection.id === 'string' && (style !== undefined || textColor !== undefined || bandTheme !== undefined || viewAllColor !== undefined)) {
        sectionDesigns[legacySection.id] = {
          ...(style === 'plain' || style === 'band' ? { style } : {}),
          ...(typeof textColor === 'string' ? { textColor } : {}),
          ...(typeof viewAllColor === 'string' ? { viewAllColor } : {}),
          ...(typeof bandTheme === 'string' ? { bandTheme: bandTheme as BandTheme } : {}),
        };
      }
      return legacySection;
    });
  }
  return {
    content,
    ...(Object.keys(sectionDesigns).length ? { sectionDesigns } : {}),
    ...(freshTabs ? { freshTabs: freshTabs as FreshTabs } : {}),
    ...(freshTabImages ? { freshTabImages: freshTabImages as FreshTabImages } : {}),
    ...(freshSectionPlacements.size ? { freshSectionPlacements: Object.fromEntries(freshSectionPlacements) } : {}),
    ...(typeof headerImageUrl === 'string' && headerImageUrl ? { headerImageUrl } : {}),
    ...(categoryCardStyles.size > 0 ? { categoryCardStyles: Object.fromEntries(categoryCardStyles) } : {}),
    ...(productImagesHiddenSectionIds.length > 0 ? { productImagesHiddenSectionIds } : {}),
  };
}

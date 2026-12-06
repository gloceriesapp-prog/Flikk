export type SectionHeadingField = 'title' | 'subtitle' | 'imageUrl' | 'showSeeAll';
export function sectionHeadingKey(scope: string, id: string, field: SectionHeadingField): string;
export function isSectionHeadingImageKey(key: string): boolean;
export function sectionHeading(
  copy: Record<string, string>,
  scope: string,
  id: string,
): { title: string; subtitle: string; imageUrl: string; showSeeAll: boolean };

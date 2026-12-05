import {
  sectionHeading,
  sectionHeadingKey,
} from '../../../../../packages/home-content/sectionHeadings.js';
export interface HeadingDraftPatch {
  title?: string | null;
  subtitle?: string | null;
  heading_image_url?: string;
  heading_see_all?: boolean;
}
export function homeSectionHeadingDraft<
  T extends { key: string; title: string | null; subtitle: string | null },
>(section: T, copy: Record<string, string>) {
  const heading = sectionHeading(copy, 'all', section.key);
  return {
    ...section,
    title: heading.title || section.title,
    subtitle: heading.subtitle || section.subtitle,
    heading_image_url: heading.imageUrl,
    heading_see_all: heading.showSeeAll,
  };
}
export function headingChangesForPatch(
  key: string,
  patch: HeadingDraftPatch,
): Record<string, string> {
  const changes: Record<string, string> = {};
  for (const [input, field] of [
    ['title', 'title'],
    ['subtitle', 'subtitle'],
    ['heading_image_url', 'imageUrl'],
    ['heading_see_all', 'showSeeAll'],
  ] as const) {
    if (Object.prototype.hasOwnProperty.call(patch, input))
      changes[sectionHeadingKey('all', key, field)] =
        patch[input] == null ? '' : String(patch[input]);
  }
  return changes;
}

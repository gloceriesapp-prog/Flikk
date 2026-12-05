// Supply the new built-in once; saved placement and hidden/scheduled rows always win.
export const NEW_FOR_YOU_KEY = 'new-for-you';
export function withNewForYouSection(sections, create) {
  if (sections.some(section => section.key === NEW_FOR_YOU_KEY)) return sections;
  let anchor = sections.findIndex(section => section.title?.trim().toLowerCase() === 'everything you need');
  if (anchor < 0) anchor = sections.findIndex(section => section.key === 'category-sections');
  if (anchor < 0) anchor = sections.findIndex(section => section.key === 'quick-categories');
  const footer = sections.findIndex(section => section.key === 'brand-footer');
  const position = anchor >= 0 ? anchor + 1 : footer >= 0 ? footer : sections.length;
  return [...sections.slice(0, position), create(), ...sections.slice(position)];
}

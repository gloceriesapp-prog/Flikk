// A card destination is published with its grid version, never a second config.
export interface CardPageSection {
  id: string; kind: 'products' | 'text' | 'banner'; enabled: boolean;
  title: string; subtitle: string; backgroundColor: string | null;
  body: string; imageUrl: string | null; layout: 'horizontal' | 'grid';
  productIds: string[]; categories: string[];
}
export interface CardPageConfig {
  enabled: boolean; title: string; subtitle: string; backgroundColor: string | null;
  showHeader: boolean; sections: CardPageSection[];
}
const record = (v: unknown): Record<string, unknown> => v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, max: number) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const colour = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null;
export function pageImageUrl(v: unknown): string | null {
  if (typeof v !== 'string' || v.length > 500) return null;
  try { const url = new URL(v); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export function defaultCardPage(): CardPageConfig {
  return { enabled: true, title: '', subtitle: '', backgroundColor: null, showHeader: true, sections: [
    { id: 'products-main', kind: 'products', enabled: true, title: 'Explore products', subtitle: '', backgroundColor: null,
      body: '', imageUrl: null, layout: 'grid', productIds: [], categories: [] },
  ] };
}
export function readCardPage(raw: unknown): CardPageConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = record(raw); const seen = new Set<string>();
  const sections: CardPageSection[] = [];
  for (const value of Array.isArray(p.sections) ? p.sections.slice(0, 8) : []) {
    const s = record(value);
    if (typeof s.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(s.id) || seen.has(s.id) || !['products', 'text', 'banner'].includes(String(s.kind))) continue;
    seen.add(s.id);
    sections.push({ id: s.id, kind: s.kind as CardPageSection['kind'], enabled: s.enabled !== false,
      title: text(s.title, 80), subtitle: text(s.subtitle, 160), backgroundColor: colour(s.backgroundColor),
      body: text(s.body, 2000), imageUrl: pageImageUrl(s.imageUrl), layout: s.layout === 'horizontal' ? 'horizontal' : 'grid',
      productIds: Array.isArray(s.productIds) ? [...new Set(s.productIds.filter((id): id is string => typeof id === 'string' && uuid.test(id)).map(id => id.toLowerCase()))].slice(0, 30) : [],
      categories: Array.isArray(s.categories) ? [...new Set(s.categories.filter((c): c is string => typeof c === 'string' && !!c.trim() && c.length <= 60).map(c => c.trim()))].slice(0, 12) : [],
    });
  }
  return { enabled: p.enabled === true, title: text(p.title, 80), subtitle: text(p.subtitle, 160), backgroundColor: colour(p.backgroundColor), showHeader: p.showHeader !== false, sections };
}
export function cardPageErrors(raw: unknown): { path: string; message: string }[] {
  if (raw === undefined || raw === null) return [];
  const errors: { path: string; message: string }[] = [];
  const add = (path: string, message: string) => errors.push({ path, message });
  const p = record(raw); const page = readCardPage(raw);
  if (!page) return [{ path: 'page', message: 'Choose a valid destination page.' }];
  for (const [path, value, max] of [['title', p.title, 80], ['subtitle', p.subtitle, 160]] as const)
    if (typeof value !== 'string' || value.length > max) add(`page.${path}`, `Page ${path} must be text up to ${max} characters.`);
  if (typeof p.enabled !== 'boolean' || typeof p.showHeader !== 'boolean') add('page', 'Page visibility settings must be on or off.');
  if (p.backgroundColor != null && !colour(p.backgroundColor)) add('page.backgroundColor', 'Choose a #RRGGBB background colour.');
  if (!Array.isArray(p.sections) || p.sections.length > 8) add('page.sections', 'Add up to 8 page sections.');
  if (page.enabled && !page.sections.some(s => s.enabled)) add('page.sections', 'Show at least one section on this page.');
  const ids = new Set<string>();
  for (const [index, value] of (Array.isArray(p.sections) ? p.sections.slice(0, 9) : []).entries()) {
    const s = record(value); const at = (field: string, message: string) => add(`page.sections.${index}.${field}`, message);
    if (typeof s.id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(s.id) || ids.has(s.id)) at('id', 'Every section needs a unique identifier.');
    ids.add(String(s.id));
    if (!['products', 'text', 'banner'].includes(String(s.kind))) at('kind', 'Choose Products, Text or Image banner.');
    if (typeof s.enabled !== 'boolean') at('enabled', 'Section visibility must be on or off.');
    for (const [field, max] of [['title', 80], ['subtitle', 160], ['body', 2000]] as const)
      if (typeof s[field] !== 'string' || (s[field] as string).length > max) at(field, `Use text up to ${max} characters.`);
    if (s.kind === 'text' && !text(s.body, 2000)) at('body', 'Add text for this section.');
    if ((s.kind === 'banner' && !pageImageUrl(s.imageUrl)) || (s.imageUrl != null && !pageImageUrl(s.imageUrl))) at('imageUrl', 'Upload an HTTPS image for this banner.');
    if (s.backgroundColor != null && !colour(s.backgroundColor)) at('backgroundColor', 'Choose a #RRGGBB colour.');
    if (!['horizontal', 'grid'].includes(String(s.layout))) at('layout', 'Choose Horizontal or Grid.');
    if (!Array.isArray(s.productIds) || s.productIds.length > 30 || s.productIds.some(id => typeof id !== 'string' || !uuid.test(id)) || new Set(s.productIds).size !== s.productIds.length) at('productIds', 'Choose up to 30 distinct catalogue products.');
    if (!Array.isArray(s.categories) || s.categories.length > 12 || s.categories.some(c => typeof c !== 'string' || !c.trim() || c.length > 60)) at('categories', 'Choose up to 12 catalogue categories.');
  }
  return errors;
}

export function selectCardPageProducts<T extends { id: string; category?: string | null }>(section: CardPageSection, main: T[], all: T[]): T[] {
  const byId = new Map(all.map(product => [product.id, product]));
  const selected = section.productIds.length ? section.productIds.flatMap(id => byId.has(id) ? [byId.get(id)!] : []) : main;
  return section.categories.length ? selected.filter(product => !!product.category && section.categories.includes(product.category)) : selected;
}

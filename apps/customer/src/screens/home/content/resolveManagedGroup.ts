import { orderSectionProducts, resolveSectionStyles, selectContentProducts, type HomeContentSection, type ResolvedSectionStyle } from './contracts';
import type { ApiProduct } from '../../../api/products';

/** One resolver invocation per Fresh choice, so themes never leak between choices. */
export function resolveManagedGroup(sections: HomeContentSection[], products: ApiProduct[], ready: boolean) {
  const stock = orderSectionProducts(products);
  const selected = new Map(sections.filter(s => s.kind === 'products').map(s => [s.id, selectContentProducts(stock, s.selection)]));
  const counts = ready ? Object.fromEntries([...selected].map(([id, rows]) => [id, rows.length])) : {};
  const resolved = resolveSectionStyles(sections, counts);
  const merged = new Set<string>();
  return resolved.flatMap(item => {
    if (!item.gridGroup) return [{ ...item, section: item.section.kind === 'products' ? { ...item.section, style: item.style } : item.section }];
    if (merged.has(item.gridGroup)) return [];
    merged.add(item.gridGroup);
    const ids = [...new Set(resolved.filter(row => row.gridGroup === item.gridGroup)
      .flatMap(row => (selected.get(row.section.id) ?? []).map(p => p.id)))];
    const section: HomeContentSection = { ...item.section, style: 'plain', layout: 'grid', columns: 2, limit: 24,
      selection: { ...item.section.selection, mode: 'manual', productIds: ids, categoryIds: [], storeIds: [], includeTerms: [], excludeTerms: [], discountedOnly: false } };
    return [{ ...item, section, style: 'plain', count: ids.length, showViewAll: false } as ResolvedSectionStyle];
  });
}

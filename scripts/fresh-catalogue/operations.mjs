import { createSection, validateContent, freshSectionPlacement } from '../../packages/home-content/index.js';
export function productWrite(item, product, subcategoryId, category) {
  if (product.product_variants.length !== 1) throw new Error(`Review multiple packs before updating ${item.name}.`);
  if (!Number.isSafeInteger(item.price) || item.price <= 0) throw new Error('Invalid catalogue price.');
  const previous = product.product_variants[0];
  const unitType = item.unit === 'kg' ? 'kg' : 'pc';
  const quantity = 1;
  const label = { kg: '1 kg', piece: '1 pc', bunch: '1 bunch', box: '1 box' }[item.unit];
  if (!label) throw new Error('Unsupported catalogue selling unit.');
  const samePack = previous.unit_type === unitType && Number(previous.quantity) === quantity;
  const mrp = samePack && previous.original_price != null && Number(previous.original_price) >= item.price ? Number(previous.original_price) : null;
  return {
    p_product: product.id, p_store: null,
    p_fields: { name: item.name, unit: label, price: item.price, original_price: mrp, category, sub_category_id: subcategoryId,
      ...(product.local_name ? {} : { local_name: product.name === item.name ? null : product.name }) },
    p_variants: [{ id: previous.id, unit_type: unitType, quantity, price: item.price, original_price: mrp,
      ...(previous.stock_quantity == null ? {} : { stock_quantity: previous.stock_quantity }) }],
  };
}
export function buildFreshContent(content, manifest, rows) {
  const groups = manifest.groups.map(group => {
    const productIds = group.items.flatMap(item => {
      const row = rows.find(row => row.name === item.name);
      return row?.productId ? [row.productId] : [];
    });
    return { ...createSection('products', group.id, group.title), subtitle: group.subtitle,
      freshPlacement: group.placement, layout: 'grid', columns: 3, limit: 6, buttonEnabled: true, buttonLabel: 'View All', hideWhenEmpty: true,
      selection: { ...createSection('products', 'selection').selection, mode: 'manual', productIds } };
  });
  // Materialise preserved placements before removing legacy anchors. Fruit
  // sections, their product choices and the footer remain unchanged.
  const keep = content.sections.flatMap(section => {
    if (section.kind === 'footer') return [section];
    const placement = freshSectionPlacement(section, content.sections);
    return placement === 'fruits' || (placement === 'intro' && !['products', 'hero', 'stores'].includes(section.kind))
      ? [{ ...section, freshPlacement: placement }] : [];
  });
  return validateContent({ ...content, freshTabs: { ...content.freshTabs, everyday: 'Vegetables', fruits: 'Fruits', village: 'Village Fresh' },
    sections: [...keep.filter(s => s.freshPlacement === 'intro'), ...groups, ...keep.filter(s => s.freshPlacement === 'fruits'), ...keep.filter(s => s.kind === 'footer')] });
}

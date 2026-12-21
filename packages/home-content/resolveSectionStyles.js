// Existing Fresh bands already have stable IDs; use the same shared renderer
// until an explicit Admin style overrides this legacy presentation intent.
const LEGACY_FRESH_THEMES = { 'veg-leafy-greens':'leafy', 'veg-cooling-gourds':'cool', 'village-greens':'vGreens', 'village-roots':'vRoots' };
export function sectionDesign(section) {
  const theme = LEGACY_FRESH_THEMES[section.id];
  return section.style === undefined && theme ? { ...section, style: 'band', bandTheme: theme } : section;
}
/** Display-only resolution for one tab or Fresh choice. Unknown counts stay
 * unknown during loading: never collapse a page on an incomplete stock response.
 * Structural sections are preserved and don't count as products. */
export function resolveSectionStyles(sections, productCountsBySectionId = {}) {
  const count = section => {
    const n = productCountsBySectionId[section.id];
    return Number.isSafeInteger(n) && n >= 0 ? n : undefined;
  };
  const visible = sections.map(sectionDesign).filter(s => s.enabled && !(s.kind === 'products' && s.hideWhenEmpty && count(s) === 0));
  const shelves = visible.filter(s => s.kind === 'products');
  const total = shelves.reduce((sum, s) => sum + (count(s) ?? 0), 0);
  const small = shelves.length > 0 && shelves.every(s => count(s) !== undefined) && total > 0 && total < 8;
  const used = new Set();
  let previousBand = false;
  return visible.map(section => {
    const n = count(section);
    const product = section.kind === 'products';
    let style = product && section.style === 'band' ? 'band' : 'plain';
    let reason;
    if (product && small) { style = 'plain'; reason = 'fewer than 8 products in this group'; }
    else if (style === 'band') {
      if (n !== undefined && n < 2) reason = 'fewer than 2 products';
      else if (previousBand) reason = 'follows another band';
      else if (section.bandTheme && used.has(section.bandTheme)) reason = 'theme already used above';
      if (reason) style = 'plain';
    }
    if (style === 'band' && section.bandTheme) used.add(section.bandTheme);
    previousBand = style === 'band';
    return { section, style, ...(reason ? { reason } : {}), count: n,
      showViewAll: product && n !== undefined && n > 3 && section.buttonEnabled !== false,
      ...(product && small ? { gridGroup: shelves[0].id, columns: 2 } : {}),
    };
  });
}

/** Stable stock sorting, scoped to these shelves. No stock or prices are invented. */
export function orderSectionProducts(products) {
  const available = products.filter(p => p.is_in_stock !== false && p.isAvailable !== false && p.stock_status !== 'out_of_stock' && p.stock_quantity !== 0);
  return available.map((product, index) => ({ product, index, low: product.stock_status === 'low_stock' || (typeof product.stock_quantity === 'number' && product.stock_quantity > 0 && product.stock_quantity < 5) }))
    .sort((a, b) => Number(a.low) - Number(b.low) || a.index - b.index).map(item => item.product);
}

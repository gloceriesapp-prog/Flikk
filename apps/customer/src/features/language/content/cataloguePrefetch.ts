import type { ContentTarget } from './cache';
// Scan cached browse responses once per successful page, bounded for giant
// inventories. Never fetch products again merely to translate their labels.
export function catalogueTargets(value: unknown, limit = 600): ContentTarget[] {
  const result = new Map<string, ContentTarget>();
  const visited = new WeakSet<object>();
  let budget = 4000;
  function walk(row: unknown, depth: number) {
    if (
      !row ||
      typeof row !== 'object' ||
      visited.has(row) ||
      depth > 8 ||
      --budget < 0 ||
      result.size >= limit
    )
      return;
    visited.add(row);
    if (Array.isArray(row)) {
      for (const item of row) walk(item, depth + 1);
      return;
    }
    const record = row as Record<string, unknown>;
    if (
      typeof record.id === 'string' &&
      typeof record.name === 'string' &&
      typeof record.price === 'number' &&
      ('store_id' in record || 'storeId' in record)
    ) {
      result.set(`product:${record.id}`, { entity: 'product', entityId: record.id });
      if (Array.isArray(record.options))
        for (const option of record.options) {
          if (option && typeof option.id === 'string' && option.id !== 'main-product')
            result.set(`product_option:${option.id}`, {
              entity: 'product_option',
              entityId: option.id,
            });
        }
    }
    for (const [key, nested] of Object.entries(record))
      if (
        key !== 'source' &&
        key !== 'translated' &&
        key !== 'messages' &&
        typeof nested === 'object'
      )
        walk(nested, depth + 1);
  }
  walk(value, 0);
  return [...result.values()].slice(0, limit);
}

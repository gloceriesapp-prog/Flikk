export type ProductBadgeKind = 'fresh' | 'chilled' | 'frozen' | 'bestseller';

export interface ProductBadge {
  kind: ProductBadgeKind;
  label: string;
  colors: readonly [string, string];
}

const colors: Record<ProductBadgeKind, readonly [string, string]> = {
  fresh: ['#229E72', '#096749'],
  chilled: ['#318AC3', '#155F96'],
  frozen: ['#8D72DD', '#57409F'],
  bestseller: ['#417BE8', '#214EB1'],
};

const presets = new Map<string, readonly [ProductBadgeKind, string]>([
  ['fresh', ['fresh', 'Fresh']],
  ["today's fresh", ['fresh', 'Today']],
  ['fresh catch', ['fresh', 'Catch']],
  ['farm fresh', ['fresh', 'Harvest']],
  ['fresh baked', ['fresh', 'Baked']],
  ['today', ['fresh', 'Today']],
  ['catch', ['fresh', 'Catch']],
  ['harvest', ['fresh', 'Harvest']],
  ['baked', ['fresh', 'Baked']],
  ['chilled', ['chilled', 'Chilled']],
  ['frozen', ['frozen', 'Frozen']],
  ['bestseller', ['bestseller', 'Bestseller']],
  ['best seller', ['bestseller', 'Bestseller']],
]);

// Only explicit catalogue tags produce claims. Product names, categories and
// serving choices must never imply storage conditions or sales rankings.
export function productBadge(tag?: string): ProductBadge | undefined {
  const value = tag?.trim().toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ');
  const preset = value ? presets.get(value) : undefined;
  return preset ? { kind: preset[0], label: preset[1], colors: colors[preset[0]] } : undefined;
}

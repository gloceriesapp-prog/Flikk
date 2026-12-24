import type { ProductBadge } from './productBadge';

export interface TagStripStyle { text: string; colors: readonly [string, string]; ink: string }

// The strip at the foot of a product card for its catalogue tag: the tag's
// own colour, deeper on the left and fading to almost white on the right
// (sea for seafood, leaf for produce, sunrise for today's stock...), with
// the tag's catalogue wording in a dark shade of the same colour.
const STYLES: Record<string, TagStripStyle> = {
  Catch: { text: 'Fresh catch', colors: ['#8FCBEA', '#F1F9FD'], ink: '#06486A' },
  Harvest: { text: 'Farm fresh', colors: ['#A9DB86', '#F4FBEF'], ink: '#245A16' },
  Today: { text: "Today's fresh", colors: ['#FFC978', '#FFF8EC'], ink: '#7A3F00' },
  Fresh: { text: 'Fresh', colors: ['#93DDBD', '#F0FBF6'], ink: '#05573B' },
  Baked: { text: 'Fresh baked', colors: ['#E3B57E', '#FCF5EC'], ink: '#6A3C0E' },
  Chilled: { text: 'Chilled', colors: ['#A7CCF0', '#F2F7FD'], ink: '#174F82' },
  Frozen: { text: 'Frozen', colors: ['#C2B3F0', '#F6F3FE'], ink: '#46318F' },
  Bestseller: { text: 'Bestseller', colors: ['#F7D25A', '#FFFAE6'], ink: '#664A00' },
};

export function tagStripStyle(badge: ProductBadge): TagStripStyle {
  return STYLES[badge.label] ?? { text: badge.label, colors: ['#D5DAE1', '#F7F8FA'], ink: '#3A3F47' };
}

import type { ProductBadge } from './productBadge';

export type TagIcon = 'wave' | 'leaf' | 'sun' | 'wheat' | 'thermo' | 'snow' | 'star';
export interface TagStripStyle { text: string; colors: readonly [string, string]; ink: string; icon: TagIcon }

// The strip at the foot of a product card for its catalogue tag: a soft
// gradient in the tag's own colours (sea for seafood, leaf for produce,
// sunrise for today's stock...) and the tag's full catalogue wording.
const STYLES: Record<string, TagStripStyle> = {
  Catch: { text: 'Fresh catch', colors: ['#E3F4FB', '#B9E0F4'], ink: '#0B5E85', icon: 'wave' },
  Harvest: { text: 'Farm fresh', colors: ['#EDF8E2', '#CBEAB0'], ink: '#2F6B1F', icon: 'leaf' },
  Today: { text: "Today's fresh", colors: ['#FFF4DC', '#FFD7A0'], ink: '#8A4B08', icon: 'sun' },
  Fresh: { text: 'Fresh', colors: ['#E2F6EE', '#BCE7D4'], ink: '#0B6B4A', icon: 'leaf' },
  Baked: { text: 'Fresh baked', colors: ['#FBEFDF', '#EFD2AC'], ink: '#7A4A16', icon: 'wheat' },
  Chilled: { text: 'Chilled', colors: ['#E7F1FB', '#C7DEF4'], ink: '#1F5F96', icon: 'thermo' },
  Frozen: { text: 'Frozen', colors: ['#F0EBFB', '#D7CCF4'], ink: '#57409F', icon: 'snow' },
  Bestseller: { text: 'Bestseller', colors: ['#FFF7DA', '#FFE08A'], ink: '#7A5A00', icon: 'star' },
};

export function tagStripStyle(badge: ProductBadge): TagStripStyle {
  return STYLES[badge.label] ?? { text: badge.label, colors: ['#F1F3F6', '#E2E6EC'], ink: '#3A3F47', icon: 'leaf' };
}

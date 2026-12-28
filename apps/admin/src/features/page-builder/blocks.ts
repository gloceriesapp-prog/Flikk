// What one quick category page is made of, in the order the app shows it.
// Pure, so it is tested from backend/ with the other shared rules.
import { BUILT_IN_BLOCKS, applyPageOrder, cardRowBlockId, type PageLayout } from '../../../../../packages/home-content/pageLayout.js';
import { freshSectionPlacement, type HomeContentSection } from '../../../../../packages/home-content/index.js';
import type { SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';

export interface PageBlock {
  id: string;
  type: 'section' | 'builtin' | 'row';
  label: string;
  section?: HomeContentSection;
  row?: SlidingRow;
  /** Sections that move with this block (the Fresh choices). */
  children?: HomeContentSection[];
  hidden: boolean;
  /** Set when the app will not draw the block, with the reason. */
  note?: string;
}

type Draft = Omit<PageBlock, 'hidden'>;
const FRESH_GROUP = 'fresh-produce-tabs';

const builtIn = (contentKey: string, id: string): Draft => ({ id, type: 'builtin', label: BUILT_IN_BLOCKS[contentKey]?.find((item) => item.id === id)?.label ?? id });
const fromSection = (section: HomeContentSection): Draft => ({ id: section.id, type: 'section', label: section.title || section.kind, section });
const rowLabel = (row: SlidingRow) => (row.look === 'spotlight' ? 'Spotlight cards' : row.layout === 'tall' ? 'Category cards' : 'Sliding banners');
const fromRow = (row: SlidingRow): Draft => ({ id: cardRowBlockId(row.id), type: 'row', label: rowLabel(row), row });

/** The page as the app builds it before any order is saved. */
function builtPage(contentKey: string, sections: HomeContentSection[]): Draft[] {
  if (contentKey === 'fresh') {
    const where = sections.map((section) => (section.kind === 'footer' ? 'footer' : freshSectionPlacement(section, sections)));
    return [
      builtIn('fresh', 'fresh-promo-carousel'),
      ...sections.filter((_, i) => where[i] === 'intro').map(fromSection),
      { ...builtIn('fresh', FRESH_GROUP), children: sections.filter((_, i) => where[i] !== 'intro' && where[i] !== 'footer') },
      ...sections.filter((_, i) => where[i] === 'footer').map(fromSection),
    ];
  }
  if (contentKey === 'meat') {
    return [builtIn('meat', 'meat-category-tiles'), builtIn('meat', 'meat-trust-cards'),
      ...sections.filter((section) => section.kind !== 'footer').map(fromSection), builtIn('meat', 'meat-promo-carousel')];
  }
  if (contentKey === 'grocery') {
    const cards = builtIn('grocery', 'grocery-categories');
    const first = sections.findIndex((section) => section.kind === 'categories');
    const rest = sections.map((section, i) => (i === first ? cards : section.kind === 'categories' ? null : fromSection(section))).filter((item): item is Draft => item !== null);
    return first < 0 ? [cards, ...rest] : rest;
  }
  return sections.map(fromSection);
}

export function pageBlocks(contentKey: string, sections: HomeContentSection[], rows: SlidingRow[], layout: PageLayout): PageBlock[] {
  const page = builtPage(contentKey, sections);
  const top = rows.filter((row) => row.placement !== 'bottom').map(fromRow);
  const all = [...top, ...page, ...rows.filter((row) => row.placement === 'bottom').map(fromRow)];
  const items = all.map((block) => ({ key: block.id, block: block.id, value: block }));
  // Hidden blocks stay in the list, so they can be shown again.
  const ordered = applyPageOrder(items, { order: layout.order, hidden: [] }).map((item) => item.value);
  // Admin's own category cards at the top stand in for the built-in ones.
  const replaced = rows.some((row) => row.enabled && row.layout === 'tall' && !row.look && row.placement === 'top' && row.cards.length);
  return ordered.map((block) => ({
    ...block,
    hidden: block.section ? !block.section.enabled : block.row ? !block.row.enabled : layout.hidden.includes(block.id),
    ...(replaced && (block.id === 'meat-category-tiles' || block.id === 'grocery-categories') ? { note: 'Replaced by your own category cards' } : {}),
  }));
}

/** Document order follows the block list, so older apps show the same order. */
export function sectionsInBlockOrder(sections: HomeContentSection[], blocks: PageBlock[]): HomeContentSection[] {
  const ordered = blocks.flatMap((block) => {
    if (block.section) return [block.section];
    if (block.children) return block.children;
    return block.id === 'grocery-categories' ? sections.filter((section) => section.kind === 'categories') : [];
  });
  return [...ordered, ...sections.filter((section) => !ordered.some((item) => item.id === section.id))];
}

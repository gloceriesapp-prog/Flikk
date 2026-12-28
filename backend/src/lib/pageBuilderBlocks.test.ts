import { describe, expect, it } from 'vitest';
import { pageBlocks, sectionsInBlockOrder } from '../../../apps/admin/src/features/page-builder/blocks.js';
import { createSection } from '../../../packages/home-content/index.js';

const sections = [createSection('products', 'eggs', 'Eggs'), createSection('products', 'fish', 'Fish')];
const row = { id: 'r1', enabled: true, order: 0, screen: 't', placement: 'bottom', seconds: 0, layout: 'tall' as const, cards: [] };
const none = { order: [], hidden: [] };

describe('page builder blocks', () => {
  it('lists the built-in blocks around the sections, new card rows last', () => {
    expect(pageBlocks('meat', sections, [row], none).map((block) => block.id))
      .toEqual(['meat-category-tiles', 'meat-trust-cards', 'eggs', 'fish', 'meat-promo-carousel', 'sliding-banners-r1']);
  });

  it('follows the saved order, keeps hidden blocks listed and orders the sections to match', () => {
    const blocks = pageBlocks('meat', sections, [], { order: ['fish', 'meat-trust-cards', 'eggs'], hidden: ['meat-trust-cards'] });
    expect(blocks.find((block) => block.id === 'meat-trust-cards')?.hidden).toBe(true);
    expect(sectionsInBlockOrder(sections, blocks).map((section) => section.id)).toEqual(['fish', 'eggs']);
  });

  it('shows the grocery category cards in place of the category section', () => {
    const grocery = [createSection('products', 'a'), createSection('categories', 'cats')];
    const blocks = pageBlocks('grocery', grocery, [], none);
    expect(blocks.map((block) => block.id)).toEqual(['a', 'grocery-categories']);
    expect(sectionsInBlockOrder(grocery, blocks).map((section) => section.id)).toEqual(['a', 'cats']);
  });
});

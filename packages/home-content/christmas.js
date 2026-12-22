import { createItem, createSection, createSelection } from './model.js';
export const CHRISTMAS_CARDS_ID = 'christmas-featured-cards';
export function createChristmasCardsSection() {
  const section = createSection('categories', CHRISTMAS_CARDS_ID, 'Christmas feature cards');
  return { ...section, layout: 'grid', columns: 3, limit: 3,
    items: ['Christmas Favourites', 'Festive Essentials', 'Gifts & Decor'].map((title, index) => ({
      ...createItem(`christmas-card-${index + 1}`, title), backgroundColor: '#FFFFFF',
      selection: { ...createSelection(), mode: 'manual' },
    })) };
}
// Pin the configured row, preserving edits and explicit visibility. Legacy
// documents get the same three-card starting layout until Admin publishes it.
export function withChristmasCards(sections) {
  return [sections.find(section => section.id === CHRISTMAS_CARDS_ID) ?? createChristmasCardsSection(), ...sections.filter(section => section.id !== CHRISTMAS_CARDS_ID)];
}

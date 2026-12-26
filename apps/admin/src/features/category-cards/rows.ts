import type { SlidingCard, SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';

export const newCard = (): SlidingCard => ({ title: '', subtitle: '', buttonLabel: '', imageUrl: '', bgImageUrl: '', imageFit: 'corner', bgFrom: '#3F6FE3', bgTo: '#1B3FA6', targetType: 'search', targetId: '', targetParentId: '' });

export const newCardRow = (tabId: string): SlidingRow => ({ id: `cards-${tabId}`.slice(0, 48), layout: 'tall', enabled: true, order: 0, screen: tabId, placement: 'top', seconds: 0, cards: [] });

export const rowFor = (rows: SlidingRow[], tabId: string) => rows.find((row) => row.layout === 'tall' && row.screen === tabId);

const meat = (title: string, targetId: string, bgFrom: string, bgTo: string): SlidingCard => ({ ...newCard(), title, targetType: 'meat_group', targetId, bgFrom, bgTo });

/** The three cards the Meat tab has built in, without their product pictures. */
export const MEAT_STARTER: SlidingCard[] = [
  meat('Fish & Seafood', 'fish', '#6DB6F2', '#2E86DE'),
  meat('Chicken & Eggs', 'chicken', '#3F6FE3', '#1B3FA6'),
  meat('Masalas', 'masalas', '#5CCB82', '#24984F'),
];

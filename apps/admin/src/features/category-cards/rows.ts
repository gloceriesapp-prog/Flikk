import { FRAME_FROM, FRAME_TO, STORY_PLACEMENT, STORY_ROW_ID, type SlidingCard, type SlidingRow } from '../../../../../packages/home-content/slidingBanners.js';

export const newCard = (): SlidingCard => ({ title: '', subtitle: '', buttonLabel: '', imageUrl: '', bgImageUrl: '', imageFit: 'corner', bgFrom: '#3F6FE3', bgTo: '#1B3FA6', targetType: 'search', targetId: '', targetParentId: '' });

export const newCardRow = (tabId: string): SlidingRow => ({ id: `cards-${tabId}`.slice(0, 48), layout: 'tall', enabled: true, order: 0, screen: tabId, placement: 'top', seconds: 0, cards: [] });

// "All" holds the framed cards shown below the welcome banner.
export const STORY_TAB = { id: 'all', name: 'All: framed cards below the welcome banner' };
export const newStoryRow = (): SlidingRow => ({ ...newCardRow(STORY_TAB.id), id: STORY_ROW_ID, placement: STORY_PLACEMENT, frame: true, frameFrom: FRAME_FROM, frameTo: FRAME_TO });

export const rowFor = (rows: SlidingRow[], tabId: string) => rows.find((row) => row.layout === 'tall' && !row.look && row.screen === tabId);

const meat = (title: string, targetId: string, bgFrom: string, bgTo: string): SlidingCard => ({ ...newCard(), title, targetType: 'meat_group', targetId, bgFrom, bgTo });

const fresh = (title: string, targetId: string, bgFrom: string, bgTo: string): SlidingCard => ({ ...newCard(), title, targetType: 'fresh_group', targetId, bgFrom, bgTo });

/** The Fresh tab's built-in cards, without their pictures. */
export const FRESH_STARTER: SlidingCard[] = [
  fresh('Vegetables', 'everyday', '#48A85A', '#1F6B38'),
  fresh('Fruits', 'fruits', '#FF9F43', '#D4590A'),
  fresh('Village Fresh', 'village', '#B9825A', '#7A4A2A'),
];

/** The three cards the Meat tab has built in, without their product pictures. */
export const MEAT_STARTER: SlidingCard[] = [
  meat('Fish & Seafood', 'fish', '#6DB6F2', '#2E86DE'),
  meat('Chicken & Eggs', 'chicken', '#3F6FE3', '#1B3FA6'),
  meat('Masalas', 'masalas', '#5CCB82', '#24984F'),
];

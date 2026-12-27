import { renderHook } from '@testing-library/react-native';
import { useSlidingBannerItems } from '../src/screens/home/sliding-banners/useSlidingBanners';

let mockCopy: Record<string, string> = {};
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: mockCopy }) }));
jest.mock('../src/screens/home/sliding-banners/SlidingBannerRow', () => ({ SlidingBannerRow: () => null }));
jest.mock('../src/screens/home/sliding-banners/useDefaultSlidingRow', () => ({ useDefaultSlidingRow: () => ({ cards: [] }), useDefaultStoryRow: () => ({ cards: [] }) }));

const items = ['meat-category-tiles', 'meat-trust-cards', 'section-eggs', 'meat-brand-footer'].map((key) => ({ key, node: <></> }));
const keys = async () => (await renderHook(() => useSlidingBannerItems(items, 'tab-meat'))).result.current.map((item) => item.key);

it('keeps the page as built until admin saves an order', async () => {
  mockCopy = {};
  expect(await keys()).toEqual(items.map((item) => item.key));
});

it('moves and hides blocks on the page admin edited', async () => {
  mockCopy = { 'home.pageOrder.tab-meat': JSON.stringify({ order: ['section-eggs', 'meat-category-tiles'], hidden: ['meat-trust-cards'] }) };
  expect(await keys()).toEqual(['section-eggs', 'meat-category-tiles', 'meat-brand-footer']);
});

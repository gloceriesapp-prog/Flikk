import { act, render } from '@testing-library/react-native';
import { Dimensions, FlatList } from 'react-native';
import { SlidingBannerRow } from '../src/screens/home/sliding-banners/SlidingBannerRow';

jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true }));
jest.mock('../src/screens/home/category-cards/useOpenTarget', () => ({ useOpenTarget: () => ({ open: jest.fn(), canOpen: () => true }) }));

const card = (title: string) => ({ title, subtitle: '', buttonLabel: '', imageUrl: '', imageFit: 'corner' as const, bgFrom: '#000000', bgTo: '#000000', targetType: 'search' as const, targetId: '', targetParentId: '' });
const row = (titles: string[]) => ({ id: 'r', enabled: true, order: 0, screen: 'all', placement: 'top', seconds: 3, cards: titles.map(card) });

beforeEach(() => jest.useFakeTimers());
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test('moves on one card at a time', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  await render(<SlidingBannerRow row={row(['a', 'b', 'c', 'd'])} />);
  await act(async () => { jest.advanceTimersByTime(3000 * 2); });
  expect(scroll).toHaveBeenCalledTimes(2);
  // One card (0.665 of the screen) past where the row started.
  const width = Math.round(Dimensions.get('window').width * 0.665);
  expect(scroll.mock.calls[0]![0].offset % width).toBe(0);
});

test('a single card stays still', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  await render(<SlidingBannerRow row={row(['a'])} />);
  await act(async () => { jest.advanceTimersByTime(3000 * 3); });
  expect(scroll).not.toHaveBeenCalled();
});

test('a tall row shows upright cards, stays still and has a scroll bar when they overflow', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  const view = await render(<SlidingBannerRow row={{ ...row(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), layout: 'tall' }} />);
  await act(async () => { jest.advanceTimersByTime(3000 * 3); });
  expect(view.getAllByTestId('tall-card')).toHaveLength(8);
  // A quarter of the screen, so half of the fourth card shows on a phone.
  const width = Math.round(Math.min(Dimensions.get('window').width, 520) * 0.25);
  expect(view.getAllByTestId('tall-card')[0]).toHaveStyle({ width, height: Math.round(width * 1.28) });
  expect(view.getByTestId('card-row-scrollbar', { includeHiddenElements: true })).toBeTruthy();
  expect(scroll).not.toHaveBeenCalled();
});

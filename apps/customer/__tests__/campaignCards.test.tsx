import { act, fireEvent, render } from '@testing-library/react-native';
import { FlatList } from 'react-native';
import { readCampaigns } from '../../../packages/home-content/campaignCards.js';
import { CampaignCarousel } from '../src/screens/home/campaign-cards/CampaignCarousel';
import { CampaignTint } from '../src/screens/home/campaign-cards/CampaignTint';
import { campaignLayerOpacity, useCampaignHeader, useCampaignTintStore } from '../src/screens/home/campaign-cards/campaignTintStore';
import { pinCampaigns } from '../src/screens/home/campaign-cards/pinCampaigns';

const mockOpen = jest.fn();
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true }));
jest.mock('../src/screens/home/category-cards/useOpenTarget', () => ({ useOpenTarget: () => ({ open: mockOpen, canOpen: () => true }) }));

const tile = (title: string) => ({ title, imageUrl: 'https://img.test/t.png', targetType: 'deal_zone' });
const card = (headerColor: string) => ({ headerImageUrl: 'https://img.test/h.png', headerColor, footer: 'See all', tiles: [tile('Snacks'), tile('Drinks'), tile('Dairy')] });
const campaigns = readCampaigns({ 'home.campaigns.enabled': 'true', 'home.campaigns.seconds': '4', 'home.campaigns.cards': JSON.stringify([card('#FFF1D6'), card('#EFE3FF')]) });

beforeEach(() => {
  jest.useFakeTimers();
  mockOpen.mockClear();
  useCampaignTintStore.setState({ row: null, front: 0, active: false, scrolledAway: false });
});
afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });

test('shows tiles and footer, and opens where admin chose', async () => {
  const view = await render(<CampaignCarousel campaigns={campaigns} />);
  await fireEvent.press(view.getAllByTestId('campaign-tile-0-1')[0]!);
  expect(mockOpen).toHaveBeenCalledWith(expect.objectContaining({ targetType: 'deal_zone', label: 'Drinks' }));
  expect(view.getAllByTestId('campaign-footer-0').length).toBeGreaterThan(0);
});

test('slides on its own, and stops once scrolled out of sight', async () => {
  const scroll = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => {});
  await render(<CampaignCarousel campaigns={campaigns} />);
  await act(async () => { jest.advanceTimersByTime(4000); });
  expect(scroll).toHaveBeenCalledTimes(1);
  await act(async () => { useCampaignTintStore.setState({ scrolledAway: true }); });
  await act(async () => { jest.advanceTimersByTime(12000); });
  expect(scroll).toHaveBeenCalledTimes(1);
});

test('blends the two cards on screen, including last back to first', () => {
  const at = (position: number) => [0, 1, 2].map((index) => campaignLayerOpacity(index, position, 3));
  expect(at(300)).toEqual([1, 0, 0]);
  expect(at(301.25)).toEqual([0, 1, 0.25]);
  // Card 2 sliding to card 0: the first is solid underneath, the last fades out on top.
  expect(at(302.25)).toEqual([1, 0, 0.75]);
});

test('header takes the front card colour only while the cards own it', async () => {
  const setHeader = jest.fn();
  const colours = ['#FFF1D6', '#EFE3FF'];
  function Header({ active }: { active: boolean }) {
    useCampaignHeader({ owns: true, active, colours, color: '#123456', setHeader });
    return <CampaignTint />;
  }
  const view = await render(<Header active />);
  expect(setHeader).toHaveBeenLastCalledWith('#FFF1D6', ['#FFF1D6', '#FFF1D6', '#FFF1D6']);
  await act(async () => { useCampaignTintStore.setState({ row: { position: { value: 0 } as never, width: 280, colours } }); });
  expect(view.getByTestId('campaign-tint', { includeHiddenElements: true })).toBeTruthy();
  await act(async () => { useCampaignTintStore.setState({ front: 1 }); });
  expect(setHeader).toHaveBeenLastCalledWith('#EFE3FF', ['#EFE3FF', '#EFE3FF', '#EFE3FF']);
  await view.rerender(<Header active={false} />);
  expect(setHeader).toHaveBeenLastCalledWith('#123456', undefined);
  expect(view.queryByTestId('campaign-tint', { includeHiddenElements: true })).toBeNull();
});

test('the cards move above rows placed at the top', () => {
  const keys = (list: string[]) => pinCampaigns(list.map((key) => ({ key }))).map((item) => item.key);
  expect(keys(['top-row', 'welcome-gifts', 'category-cards'])).toEqual(['welcome-gifts', 'top-row', 'category-cards']);
  expect(keys(['category-cards'])).toEqual(['category-cards']);
});

import { render } from '@testing-library/react-native';
import { HomeTopPanel } from '../src/screens/home/festive-panel/HomeTopPanel';

const mockOffer = jest.fn();
let mockCopy: Record<string, string> = {};
let mockRows: { key: string; enabled: boolean }[] = [];
jest.mock('../src/screens/home/useHomeSections', () => ({ useHomeSections: () => ({ data: mockRows }) }));
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: mockCopy }) }));
jest.mock('../src/features/welcome-offer/useWelcomeOffer', () => ({ useWelcomeOffer: () => mockOffer() }));
jest.mock('../src/screens/home/welcome-gifts/WelcomeGiftsSection', () => ({ WelcomeGiftsSection: () => { const { View } = jest.requireActual('react-native'); return <View testID="gifts" />; } }));
jest.mock('../src/screens/home/festive-panel/FestivePanel', () => ({ FestivePanel: () => { const { View } = jest.requireActual('react-native'); return <View testID="panel" />; } }));

jest.mock('../src/screens/home/deal-grid/DealGrid', () => ({ DealGrid: () => { const { View } = jest.requireActual('react-native'); return <View testID="grid" />; } }));
jest.mock('../src/screens/home/campaign-cards/CampaignCarousel', () => ({ CampaignCarousel: () => { const { View } = jest.requireActual('react-native'); return <View testID="campaigns" />; } }));

const campaign = {
  'home.welcomeBlock.style': 'campaigns',
  'home.campaigns.enabled': 'true',
  'home.campaigns.cards': JSON.stringify([{ headerImageUrl: 'https://img.test/h.png', tiles: Array(3).fill({ title: 'A', imageUrl: 'https://img.test/t.png' }) }]),
};
const dealGrid = {
  'home.welcomeBlock.style': 'grid',
  'home.dealGrid.tallTitle': 'Deals',
  'home.dealGrid.tiles': JSON.stringify(Array(4).fill({ title: 'A', imageUrl: 'https://img.test/t.png' })),
};
const on = { 'home.festivePanel.enabled': 'true', 'home.festivePanel.title': 'Hello' };

test.each([
  ['gifts left', on, { data: { status: 'active' } }, 'gifts'],
  ['all gifts used', on, { data: { status: 'completed' } }, 'panel'],
  ['offer still loading', on, { isPending: true }, 'gifts'],
  ['panel off', {}, { data: { status: 'completed' } }, 'gifts'],
  ['admin chose always', { ...on, 'home.festivePanel.showWhen': 'always' }, { data: { status: 'active' } }, 'panel'],
  ['campaign cards take the place of the gifts', campaign, { data: { status: 'active' } }, 'campaigns'],
  ['campaign cards wait for the gifts to end', { ...campaign, 'home.campaigns.showWhen': 'after-welcome' }, { data: { status: 'active' } }, 'gifts'],
  ['admin chose the deal grid', dealGrid, { data: { status: 'active' } }, 'grid'],
  ['an unfinished grid leaves the gifts', { 'home.welcomeBlock.style': 'grid' }, { data: { status: 'active' } }, 'gifts'],
])('%s', async (_name, copy, offer, shown) => {
  mockCopy = copy as Record<string, string>;
  mockOffer.mockReturnValue(offer);
  const view = await render(<HomeTopPanel />);
  expect(view.getByTestId(shown)).toBeTruthy();
});

it('draws nothing when Admin hides the block', async () => {
  mockCopy = on;
  mockRows = [{ key: 'welcome-gifts', enabled: false }];
  mockOffer.mockReturnValue({ data: { status: 'active' } });
  const view = await render(<HomeTopPanel />);
  expect(view.queryByTestId('gifts')).toBeNull();
  expect(view.queryByTestId('panel')).toBeNull();
  mockRows = [];
});

it('draws nothing when Admin chose nothing', async () => {
  mockCopy = { ...on, 'home.welcomeBlock.style': 'none' };
  mockOffer.mockReturnValue({ data: { status: 'active' } });
  const view = await render(<HomeTopPanel />);
  expect(view.queryByTestId('gifts')).toBeNull();
  expect(view.queryByTestId('panel')).toBeNull();
});

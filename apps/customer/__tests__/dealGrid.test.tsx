import { act, fireEvent, render, renderHook } from '@testing-library/react-native';
import { readDealGrid } from '../../../packages/home-content/dealGrid.js';
import { DealGrid } from '../src/screens/home/deal-grid/DealGrid';
import { dealLayout } from '../src/screens/home/deal-grid/dealLayout';
import { useCampaignHeader, useCampaignTintStore } from '../src/screens/home/campaign-cards/campaignTintStore';

const mockOpen = jest.fn();
let mockProducts: unknown[] = [];
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true }));
jest.mock('../src/screens/home/category-cards/useOpenTarget', () => ({ useOpenTarget: () => ({ open: mockOpen, canOpen: () => true }) }));
jest.mock('../src/screens/home/deal-grid/useDealProducts', () => ({ useDealProducts: () => mockProducts }));
jest.mock('../src/components/ProductDetailSheet/ProductDetailSheet', () => ({ ProductDetailSheet: () => null }));

const grid = readDealGrid({
  'home.dealGrid.tallTitle': 'New deals',
  'home.dealGrid.tiles': JSON.stringify(['Kitchen', 'Snacks', 'Care', 'Cleaning'].map(title => ({ title, imageUrl: 'https://img.test/t.png', targetType: 'deal_zone', badge: title === 'Care' ? 'Deal' : '' }))),
});
const product = (name: string, price: number, originalPrice?: number) => ({ id: name, name, price, originalPrice, imageUrl: 'https://img.test/p.png' });

beforeEach(() => {
  jest.useFakeTimers();
  mockProducts = [product('Diary', 149, 200), product('Tea', 90)];
  useCampaignTintStore.setState({ scrolledAway: false });
});
afterEach(() => jest.useRealTimers());

test('shows the four cards and opens where admin chose', async () => {
  const view = await render(<DealGrid grid={grid} />);
  await fireEvent.press(view.getByTestId('deal-tile-1'));
  expect(mockOpen).toHaveBeenCalledWith(expect.objectContaining({ targetType: 'deal_zone', label: 'Snacks' }));
  expect(view.getByText('Deal')).toBeTruthy();
});

test('the tall card goes through the products with their prices, and rests off screen', async () => {
  const view = await render(<DealGrid grid={grid} />);
  expect(view.getByText('Diary')).toBeTruthy();
  expect(view.getByText('₹200')).toBeTruthy();
  await act(async () => { jest.advanceTimersByTime(2000); });
  expect(view.getByText('Tea')).toBeTruthy();
  await act(async () => { useCampaignTintStore.setState({ scrolledAway: true }); });
  await act(async () => { jest.advanceTimersByTime(8000); });
  expect(view.getByTestId('deal-tall-card')).toHaveProp('accessibilityLabel', 'Tea');
});

test('keeps its title when no product delivers here', async () => {
  mockProducts = [];
  const view = await render(<DealGrid grid={grid} />);
  expect(view.getByText('New deals')).toBeTruthy();
});

test('matches the measured sizes on a 360 dp phone', () => {
  expect(dealLayout(360)).toMatchObject({ width: 104, small: 120, tall: 252 });
});

test('the deal grid skin fades the header and clears when Home lets go', async () => {
  const setHeader = jest.fn();
  const view = await renderHook((active: boolean) => useCampaignHeader({ owns: true, active, colours: ['#FADD39'], fade: '#FFF08F', glass: '#FCEC92', color: '#000000', setHeader }), { initialProps: true });
  expect(setHeader).toHaveBeenLastCalledWith('#FFF08F', ['#FFF08F', '#FADD39', '#FADD39']);
  expect(useCampaignTintStore.getState().skin).toEqual({ glass: '#FCEC92' });
  await view.rerender(false);
  expect(useCampaignTintStore.getState().skin).toBeNull();
});

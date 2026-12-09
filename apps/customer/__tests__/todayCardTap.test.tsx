import { act, renderHook } from '@testing-library/react-native';
import { useCardTap } from '../src/screens/home/today-grid/useCardTap';
import { defaultCardPage } from '../../../packages/today-grid/index.js';
import type { GridCard } from '../src/screens/home/today-grid/api';
const mockNavigate = jest.fn(); const mockMode = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/screens/home/data/useHomeTabs', () => ({ useHomeTabs: () => ({ data: [{ id: 'fresh-tab', name: 'Fresh' }] }) }));
jest.mock('../src/screens/home/mode-switch/useHomeModeStore', () => ({ useHomeModeStore: (select: (state: unknown) => unknown) => select({ setMode: mockMode }) }));
jest.mock('../src/screens/home/today-grid/api', () => ({ fetchCardProducts: jest.fn() }));
jest.mock('../src/screens/home/today-grid/addAllToCart', () => ({ addAllToCart: jest.fn() }));
const card: GridCard = { id: 'fruits-vegetables', title: 'Fresh picks', tag: '', line: '', accent: '#155DFC', tagBg: '#155DFC', tagText: '#FFFFFF', imageUrls: [], bannerUrl: null, categories: [], target: { type: 'tab', id: 'fresh' } };
beforeEach(() => { mockNavigate.mockClear(); mockMode.mockClear(); });
it('opens the configured page when enabled and preserves the existing destination when off', async () => {
  const hook = await renderHook(() => useCardTap());
  const page = defaultCardPage();
  await act(async () => { await hook.result.current({ ...card, page }); });
  expect(mockNavigate).toHaveBeenLastCalledWith('TodayCard', expect.objectContaining({ card: expect.objectContaining({ page }) }));
  await act(async () => { await hook.result.current({ ...card, page: { ...page, enabled: false } }); });
  expect(mockNavigate).toHaveBeenLastCalledWith('HomeCategory', { tabId: 'fresh-tab' });
});
it.each<GridCard['target']>([
  { type: 'tab', id: 'fresh' }, { type: 'tab', id: 'udupi' },
  { type: 'tab', id: 'preorder' }, { type: 'brands' },
  { type: 'action', id: 'preorder-list' },
])('keeps an uploaded page header instead of bypassing it for $type', async target => {
  const hook = await renderHook(() => useCardTap());
  const bannerUrl = 'https://images.gloceries.com/appsui/custom-page.webp';
  await act(async () => { await hook.result.current({ ...card, target, bannerUrl }); });
  expect(mockNavigate).toHaveBeenLastCalledWith('TodayCard', expect.objectContaining({ card: expect.objectContaining({ bannerUrl, target }) }));
  expect(mockMode).not.toHaveBeenCalled();
});

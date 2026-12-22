import { renderHook } from '@testing-library/react-native';
import { useHomeTabs } from '../src/screens/home/data/useHomeTabs';
import { useCopyText } from '../src/api/appConfig';
import { DEFAULT_CONTENT } from '../src/screens/home/content/contracts';

const mockTabs = [{ id: 'fresh', name: 'Fresh', tiles: [], banners: [] }];
let mockContent = [{ tabKey: 'fresh', homeTabId: 'fresh', content: DEFAULT_CONTENT.fresh }];
let mockConfig = { copy: { 'custom.copy': 'Original text' } };
jest.mock('@tanstack/react-query', () => ({ useQuery: ({ queryKey }: { queryKey: string[] }) => ({
  data: queryKey[0] === 'home-tabs' ? mockTabs : mockConfig,
}) }));
jest.mock('../src/screens/home/content/useHomeContent', () => ({ useHomeContent: () => ({ data: mockContent }) }));
jest.mock('../src/screens/home/festival/greeting/useFestivalGreeting', () => ({ useFestivalGreeting: () => ({ data: undefined }) }));
jest.mock('../src/api/client', () => ({ apiRequest: jest.fn() }));

it('keeps deferred tab inputs stable on unrelated renders and updates admin edits', async () => {
  const hook = await renderHook(() => useHomeTabs());
  const original = hook.result.current.data;
  await hook.rerender({});
  expect(hook.result.current.data).toBe(original);
  expect(hook.result.current.data[0]).toBe(original[0]);
  mockContent = [{ ...mockContent[0], content: { ...mockContent[0].content, tabTitle: 'New fresh title' } }];
  await hook.rerender({});
  expect(hook.result.current.data[0].label).toBe('New fresh title');
  expect(hook.result.current.data).not.toBe(original);
});

it('keeps section copy callbacks stable while publishing actual copy changes', async () => {
  const hook = await renderHook(() => useCopyText());
  const original = hook.result.current;
  await hook.rerender({});
  expect(hook.result.current).toBe(original);
  mockConfig = { copy: { 'custom.copy': 'Updated text' } };
  await hook.rerender({});
  expect(hook.result.current('custom.copy')).toBe('Updated text');
  expect(hook.result.current).not.toBe(original);
});

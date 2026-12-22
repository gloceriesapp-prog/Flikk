import { render } from '@testing-library/react-native';
import { QuickCategoriesSection } from '../src/screens/home/quick-categories/QuickCategoriesSection';
import { quickCategoriesEnabled } from '../src/screens/home/quick-categories/useQuickCategoriesEnabled';
import { validateAppContentInput } from '../../admin/src/lib/appContentValidation';

let mockCopy: Record<string, string> = {};
jest.mock('../src/api/appConfig', () => ({
  useAppConfig: () => ({ copy: mockCopy }), useCopy: () => '', useCopyImage: () => '',
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('../src/screens/home/data/useHomeTabs', () => ({ useHomeTabs: () => ({ data: [
  { id: 'grocery', name: 'Grocery', tiles: [], banners: [] },
] }) }));
jest.mock('../src/screens/home/components/SectionTitle', () => ({ SectionTitle: () => null }));
jest.mock('../src/screens/home/quick-categories/QuickCategoryCard', () => ({
  QuickCategoryCard: () => {
    const { View } = jest.requireActual('react-native');
    return <View testID="quick-category-card" />;
  },
}));
beforeEach(() => { mockCopy = {}; });

it('keeps existing installs enabled until explicitly switched off', () => {
  const enabledSettings: Record<string, string>[] = [{}, { 'home.quickCategories.enabled': '' }, { 'home.quickCategories.enabled': 'true' }];
  for (const copy of enabledSettings) {
    expect(quickCategoriesEnabled(copy)).toBe(true);
  }
  expect(quickCategoriesEnabled({ 'home.quickCategories.enabled': 'false' })).toBe(false);
});

it('removes the entire shortcut section and restores its saved cards when enabled', async () => {
  const screen = () => <QuickCategoriesSection onSelectCategory={jest.fn()} />;
  const view = await render(screen());
  expect(view.getAllByTestId('quick-category-card')).toHaveLength(1);
  mockCopy = { 'home.quickCategories.enabled': 'false' };
  await view.rerender(screen());
  expect(view.toJSON()).toBeNull();
  mockCopy = { 'home.quickCategories.enabled': 'true' };
  await view.rerender(screen());
  expect(view.getAllByTestId('quick-category-card')).toHaveLength(1);
});

it('validates the master switch through the existing Admin settings save', () => {
  const input = { aboutTitle: 'Gloceries', copy: { 'home.quickCategories.enabled': 'false', 'home.newForYou.title': 'New arrivals' } };
  expect(validateAppContentInput(input).copy).toEqual(input.copy);
  expect(() => validateAppContentInput({ ...input, copy: { 'home.quickCategories.enabled': 'off' } })).toThrow('must be true or false');
});

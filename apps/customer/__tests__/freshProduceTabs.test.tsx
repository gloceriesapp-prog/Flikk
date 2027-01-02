import { fireEvent, render } from '@testing-library/react-native';
import { createSection } from '../src/screens/home/content/contracts';
import { FreshCategoryTiles } from '../src/screens/home/fresh/FreshCategoryTiles';
import { TallCard } from '../src/screens/home/sliding-banners/TallCard';
import { freshGroupSidebar } from '../src/screens/home/fresh/freshGroups';
import { CATEGORY_PAGES } from '../../../packages/category-navigation/pages.cjs';
import { freshChoiceProducts, partitionFreshSections } from '../src/screens/home/fresh/freshProduceSections';
const mockNavigate = jest.fn();
let mockCounts: Record<string, number> = { everyday: 4, fruits: 2 };
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/screens/home/fresh/useFreshGroups', () => ({ useFreshGroups: () => ({ groups: ['everyday', 'fruits'].map(key => ({ key, count: mockCounts[key], sidebar: [] })) }) }));
// Explicit legacy fixture: new-install seeds intentionally changed, but old
// published documents still partition by these IDs when placement is absent.
const legacySections = [createSection('products','everyday-fresh'), createSection('products','everyday-vegetables'), createSection('products','fruit-favourites'), createSection('hero','home-grown-nearby'), createSection('footer','footer')];

it('keeps Everyday Fresh above the selector and separates fruit and village content', () => {
  const parts = partitionFreshSections(legacySections);
  expect(parts.intro.at(-1)?.id).toBe('everyday-fresh');
  expect(parts.everyday.some(section => section.id === 'everyday-vegetables')).toBe(true);
  expect(parts.everyday.some(section => section.id === 'home-grown-nearby')).toBe(false);
  expect(parts.fruits.map(section => section.id)).toEqual(['fruit-favourites']);
  expect(parts.everyday.some(section => section.id === 'fruit-favourites')).toBe(false);
  expect(parts.village.map(section => section.id)).toEqual(['home-grown-nearby']);
  expect(parts.footer.every(section => section.kind === 'footer')).toBe(true);
});
it('respects Admin visibility and keeps reordered village content out of the shared intro', () => {
  const sections = structuredClone(legacySections);
  const village = sections.find(section => section.id === 'home-grown-nearby')!;
  const reordered = [village, ...sections.filter(section => section !== village)];
  expect(partitionFreshSections(reordered).intro.some(section => section.id === village.id)).toBe(false);
  expect(partitionFreshSections(reordered).village).toEqual([village]);
  village.enabled = false;
  expect(partitionFreshSections(reordered).village).toEqual([]);
});

it('uses explicit placements for new, renamed and reordered sections', () => {
  const sections = structuredClone(legacySections);
  const shelf = { ...sections[0], id: 'village-vegetables', title: 'Local harvest', freshPlacement: 'village' as const };
  const shared = { ...sections[0], id: 'shared-picks', freshPlacement: 'both' as const };
  const mango = { ...sections[0], id: 'mango-season', freshPlacement: 'fruits' as const };
  const parts = partitionFreshSections([shelf, shared, mango, ...sections]);
  expect(parts.fruits.map(s => s.id)).toEqual(['shared-picks', 'mango-season', 'fruit-favourites']);
  expect(parts.everyday.some(s => s.id === mango.id)).toBe(false);
  expect(parts.village.map(s => s.id)).toEqual(['village-vegetables', 'shared-picks', 'home-grown-nearby']);
  expect(parts.everyday.some(s => s.id === shelf.id)).toBe(false);
  expect(parts.everyday.some(s => s.id === shared.id)).toBe(true);
  expect(parts.intro.some(s => s.id === shelf.id || s.id === shared.id)).toBe(false);
});
it('counts each nearby product of a choice once', () => {
  const a = { ...createSection('products', 'a', 'A'), selection: { ...createSection('products', 'a', 'A').selection, mode: 'manual' as const, productIds: ['p1', 'p2'] } };
  const b = { ...a, id: 'b', selection: { ...a.selection, productIds: ['p2', 'p3'] } };
  const products = ['p1', 'p2', 'p3', 'p4'].map(id => ({ id, name: id, category: 'Vegetables', store_id: 's1', price: 10, original_price: null }));
  expect(freshChoiceProducts([a, b], products)).toHaveLength(3);
  expect(freshChoiceProducts([], products)).toHaveLength(0);
});


it('shows the three Fresh cards, each opening its own page', async () => {
  const view = await render(<FreshCategoryTiles village={{ sectionId: 'home-grown-nearby' }} />);
  for (const name of ['Vegetables', 'Fruits', 'Village Fresh']) expect(view.getByText(name)).toBeTruthy();
  await fireEvent.press(view.getByTestId('fresh-group-fruits'));
  expect(mockNavigate).toHaveBeenLastCalledWith('FreshGroup', { group: 'fruits' });
  await fireEvent.press(view.getByTestId('fresh-group-village'));
  expect(mockNavigate).toHaveBeenLastCalledWith('HomeContentCollection', { tabKey: 'fresh', sectionId: 'home-grown-nearby' });
});
it('uses admin names and hides a card with nothing nearby', async () => {
  mockCounts = { everyday: 3, fruits: 0 };
  const view = await render(<FreshCategoryTiles titles={{ everyday: 'Daily Veg', village: 'Local Harvest' }} />);
  expect(view.getByText('Daily Veg')).toBeTruthy();
  expect(view.queryByTestId('fresh-group-fruits')).toBeNull();
  expect(view.queryByTestId('fresh-group-village')).toBeNull();
});
it('gives each card page only its own stocked groups', () => {
  const page = CATEGORY_PAGES.find(item => item.name === 'Fruits & Veg')!;
  const rows = page.groups.map(group => ({ id: group.id, label: group.name, itemCount: group.name === 'Roots' ? 0 : 1 }));
  expect(freshGroupSidebar('everyday', rows).map(row => row.label)).toEqual(['Vegetables', 'Gourds', 'Leafy Greens', 'Daily Needs']);
  expect(freshGroupSidebar('fruits', rows).map(row => row.label)).toEqual(['Fruits']);
});

it('draws a card title in the colour admin chose, else white', async () => {
  const card = { title: 'Sweets', imageUrl: '', bgFrom: '#FFFFFF', bgTo: '#FFFFFF' };
  const view = await render(<TallCard card={{ ...card, titleColor: '#7A1F1F' }} width={90} height={115} onPress={jest.fn()} />);
  expect(view.getByText('Sweets')).toHaveStyle({ color: '#7A1F1F' });
  await view.rerender(<TallCard card={card} width={90} height={115} onPress={jest.fn()} />);
  expect(view.getByText('Sweets')).toHaveStyle({ color: '#FFFFFF' });
});


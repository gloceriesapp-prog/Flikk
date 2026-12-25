import { fireEvent, render } from '@testing-library/react-native';
import { TodayGridView, headerRatio } from '../src/screens/home/today-grid/components/TodayGridView';
import { TodayGridSkeleton } from '../src/screens/home/today-grid/components/TodayGridSkeleton';
import { bentoCarouselMetrics, bentoLoopItems } from '../src/screens/home/today-grid/carousel/carouselLayout';
import type { GridCard, TodayGrid } from '../src/screens/home/today-grid/api';

jest.mock('../src/screens/home/today-grid/carousel/useCardsWithContent', () => ({
  ...jest.requireActual('../src/screens/home/today-grid/carousel/useCardsWithContent'),
  useCardsWithContent: (cards: unknown[]) => cards,
}));
jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('../src/screens/home/today-grid/analytics',()=>({trackImpression:jest.fn()}));
jest.mock('../src/screens/home/today-grid/carousel/BentoCarouselPanel',()=>({BentoCarouselPanel:({card,onPress,duplicate}:{card:GridCard;onPress:()=>void;duplicate:boolean})=>{const {Pressable,Text}=jest.requireActual('react-native');return <Pressable accessibilityRole="button" accessibilityElementsHidden={duplicate} testID={`bento-panel-${card.id}`} onPress={onPress}><Text>{card.title}</Text></Pressable>;}}));
const card = (id: string): GridCard => ({ id: id as GridCard['id'], title: id, tag: 'From ₹10', line: '', accent: '#155DFC', tagBg: '#155DFC', tagText: '#FFFFFF', imageUrl: 'https://img/card', imageUrls: [], target: { type: 'categories', categories: ['Snacks'] }, bannerUrl: null, categories: ['Snacks'] });
const grid = (count: number): TodayGrid & { hero: GridCard } => ({ enabled: true, hero: card('todays-catch'), slot: 'morning', generatedAt: '', cards: ['milk-breakfast', 'your-usuals', 'breakfast-ready', 'tea-coffee'].slice(0, count).map(card) });

it('hides the disabled Admin header and keeps all five scheduled cards in the carousel', async () => {
  const view = await render(<TodayGridView grid={grid(4)} headerImageUrl="https://img/header" onTap={jest.fn()} />);
  expect(view.queryByLabelText('Today on Gloceries')).toBeNull();
  expect(view.getAllByTestId(/^bento-panel-/)).toHaveLength(5);
  expect(view.getByTestId('today-grid-carousel')).toBeTruthy();
});
it('keeps partial schedules visible instead of dropping an odd card', async () => {
  const view = await render(<TodayGridView grid={grid(3)} headerImageUrl="https://img/header" onTap={jest.fn()} />);
  expect(view.getAllByTestId(/^bento-panel-/)).toHaveLength(4);
});
it('preserves card destinations and the hero-first position', async () => {
  const onTap = jest.fn();
  const view = await render(<TodayGridView grid={grid(4)} headerImageUrl="https://img/header" onTap={onTap} />);
  await fireEvent.press(view.getByTestId('bento-panel-todays-catch'));
  expect(onTap).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'todays-catch' }), 0);
  await fireEvent.press(view.getByTestId('bento-panel-breakfast-ready'));
  expect(onTap).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'breakfast-ready' }), 3);
});
it('handles one panel without unnecessary paging controls', async () => {
  const view = await render(<TodayGridView grid={grid(0)} headerImageUrl="https://img/header" onTap={jest.fn()} />);
  expect(view.getAllByTestId(/^bento-panel-/)).toHaveLength(1);
  expect(view.queryByLabelText('Show todays-catch')).toBeNull();
});
it.each([320, 390, 768])('fits the panel and adjacent preview at width %s', width => {
  const { panelWidth, inset } = bentoCarouselMetrics(width);
  expect(panelWidth + inset * 2).toBe(width);
  expect(panelWidth).toBeLessThan(width);
});
it('shows a matching carousel loading placeholder', async () => {
  const view = await render(<TodayGridSkeleton />);
  expect(view.getByTestId('today-grid-skeleton')).toBeTruthy();
});
it('keeps uploaded header proportions and rejects broken dimensions', () => {
  expect(headerRatio(1200, 400)).toBe(3);
  expect(headerRatio(1600, 200)).toBe(8);
  expect(headerRatio(0, 400)).toBeNull();
});

it('repeats only boundary cards around the hero-first collection', () => {
  const loop = bentoLoopItems(['hero', 'second', 'third']);
  expect(loop.map(entry => entry.item)).toEqual(['third', 'hero', 'second', 'third', 'hero']);
  expect(loop[1]).toMatchObject({ item: 'hero', index: 0, duplicate: false });
  expect(bentoLoopItems(['hero'])).toHaveLength(1);
});

it.each([360, 430])('fits the carousel panels to a %ipx screen', async (width) => {
  const dimensions = jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width, height: 900, scale: 3, fontScale: 1 });
  try {
    const { panelWidth, inset } = bentoCarouselMetrics(width);
    expect(panelWidth + inset * 2).toBe(width);
    const view = await render(<TodayGridView headerImageUrl="https://img/header" grid={grid(4)} onTap={jest.fn()} />);
    expect(view.getAllByTestId(/^bento-panel-/)).toHaveLength(5);
  } finally { dimensions.mockRestore(); }
});

it('keeps the hero first and all scheduled cards in order', async () => {
  const view = await render(<TodayGridView headerImageUrl="https://img/header" grid={grid(4)} onTap={jest.fn()} />);
  expect(view.getAllByTestId(/^bento-panel-/).map(node => node.props.testID)).toEqual([
    'bento-panel-todays-catch', 'bento-panel-milk-breakfast', 'bento-panel-your-usuals',
    'bento-panel-breakfast-ready', 'bento-panel-tea-coffee',
  ]);
});

it('shows discounts as yellow badges and other tags as maroon pills', () => {
  const { isDiscountTag } = jest.requireActual('../src/screens/home/today-grid/layout');
  for (const tag of ['₹40 off', 'Up to 30%', 'Up to 33% OFF', '₹1,200 off']) expect(isDiscountTag(tag)).toBe(true);
  for (const tag of ['Order by 5 AM', 'Malpe', 'From ₹20', 'Landed 6:40 AM', 'Trending']) expect(isDiscountTag(tag)).toBe(false);
});

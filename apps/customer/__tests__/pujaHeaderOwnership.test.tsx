import { act, render } from '@testing-library/react-native';
import { PujaCarousel } from '../src/screens/home/app-tiles/views/puja/PujaCarousel';
import { useAppTileStore } from '../src/screens/home/app-tiles/useAppTileStore';
import { useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';
import { pujaCards } from '../src/screens/home/app-tiles/views/puja/pujaCards';

let mockFocused = true;
let mockChange: (index: number) => void;
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => mockFocused }));
jest.mock('../src/screens/home/promo-carousel/LoopCarousel', () => ({ LoopCarousel: ({ onActiveChange }: { onActiveChange: typeof mockChange }) => { mockChange = onActiveChange; return null; } }));
jest.mock('../src/screens/home/app-tiles/views/puja/PujaListCard', () => ({ PujaListCard: () => null }));
jest.mock('../src/screens/home/app-tiles/views/puja/PujaPosterCard', () => ({ PujaPosterCard: () => null }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));

beforeEach(() => { mockFocused = true; useAppTileStore.setState({ selected: 'puja' }); });

it('cannot repaint the next tile from an outgoing carousel callback', async () => {
  const poster = pujaCards([])[0]!;
  const cards = [poster, { ...poster, key: 'second', palette: { ...poster.palette, header: '#FFF0DC' } }];
  await render(<PujaCarousel cards={cards} tint="#EEF6EA" onTint={jest.fn()} />);
  await act(() => {
    useAppTileStore.getState().select('meat');
    useHomeHeaderThemeStore.getState().setColor('#0B5E85');
    mockChange(1);
  });
  expect(useHomeHeaderThemeStore.getState().color).toBe('#0B5E85');
});

it('retains the centred card colour when product data refreshes', async () => {
  const onTint = jest.fn();
  const poster = pujaCards([])[0]!;
  const cards = [poster, { ...poster, key: 'second', palette: { ...poster.palette, header: '#FFF0DC' } }];
  const view = await render(<PujaCarousel cards={cards} tint="#EEF6EA" onTint={onTint} />);
  await act(() => mockChange(1));
  await view.rerender(<PujaCarousel cards={[...cards]} tint="#EEF6EA" onTint={onTint} />);
  expect(onTint).toHaveBeenLastCalledWith(cards[1]!.palette.header);
});

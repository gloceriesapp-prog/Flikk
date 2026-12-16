import { act, fireEvent, render } from '@testing-library/react-native';
import { FeaturedSweetCategories } from '../src/screens/home/sweets/featured-categories/FeaturedSweetCategories';
import { useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';

it('continues the pink banner colour independently of the global header', async () => {
  useHomeHeaderThemeStore.setState({ color: '#FF5200' });
  const view = await render(<FeaturedSweetCategories selected={null} onSelect={jest.fn()} />);
  expect(view.getByTestId('sweets-featured-categories').props.style.backgroundColor).toBe('#FFD4E1');
  expect(view.getAllByTestId(/^featured-sweet-/)).toHaveLength(6);
  await act(() => useHomeHeaderThemeStore.getState().setColor('#F07AAE'));
  expect(view.getByTestId('sweets-featured-categories').props.style.backgroundColor).toBe('#FFD4E1');
});
it('uses the existing category IDs and lets the same selection toggle off', async () => {
  const select = jest.fn();
  const view = await render(<FeaturedSweetCategories selected={null} onSelect={select} />);
  await fireEvent.press(view.getByRole('button', { name: 'Kaju' }));
  expect(select).toHaveBeenLastCalledWith('kaju');
  await view.rerender(<FeaturedSweetCategories selected="kaju" onSelect={select} />);
  expect(view.getByRole('button', { name: 'Kaju' }).props.accessibilityState.selected).toBe(true);
  await fireEvent.press(view.getByRole('button', { name: 'Kaju' }));
  expect(select).toHaveBeenLastCalledWith(null);
});
it.each([360, 430])('fits three cards per row on a %sdp screen', async width => {
  const dimensions = jest.spyOn(jest.requireActual('react-native'), 'useWindowDimensions').mockReturnValue({ width, height: 900, scale: 3, fontScale: 1 });
  try {
    const view = await render(<FeaturedSweetCategories selected={null} onSelect={jest.fn()} />);
    const cards = view.getAllByTestId(/^featured-sweet-/);
    expect(cards).toHaveLength(6);
    const cardWidth = cards[0].props.style.width;
    expect(cardWidth * 3 + 20 + 32).toBeLessThanOrEqual(width);
    for (const card of cards) expect(card.props.style.width).toBe(cardWidth);
  } finally { dimensions.mockRestore(); }
});

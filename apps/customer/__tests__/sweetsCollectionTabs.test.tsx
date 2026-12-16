import { fireEvent, render } from '@testing-library/react-native';
import { SweetsCollectionTabs } from '../src/screens/home/sweets/collection-tabs/SweetsCollectionTabs';
import { COLLECTION_PREVIEW_CARDS } from '../src/screens/home/sweets/collection-tabs/previewCards';
import { useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';

it('shows four curved choices on the pink banner colour and keeps one sliding indicator', async () => {
  useHomeHeaderThemeStore.setState({ color: '#FF5200' });
  const change = jest.fn();
  const view = await render(<SweetsCollectionTabs value="picks" onChange={change} />);
  expect(view.getByTestId('sweets-collection-tabs').props.style.backgroundColor).toBe('#FFD4E1');
  expect(view.getAllByRole('tab')).toHaveLength(4);
  const indicator = view.getByTestId('sweets-collection-indicator');
  await fireEvent.press(view.getByRole('tab', { name: 'Kaju Specials' }));
  expect(change).toHaveBeenCalledWith('kaju');
  await view.rerender(<SweetsCollectionTabs value="kaju" onChange={change} />);
  expect(view.getByTestId('sweets-collection-indicator')).toBe(indicator);
  expect(view.getByRole('tab', { name: 'Kaju Specials' }).props.accessibilityState.selected).toBe(true);
});
it.each(['picks', 'kaju', 'bengali', 'namkeen'] as const)('keeps six distinct local preview cards for %s', mode => {
  expect(COLLECTION_PREVIEW_CARDS[mode]).toHaveLength(6);
  expect(new Set(COLLECTION_PREVIEW_CARDS[mode].map(item => item.id)).size).toBe(6);
});

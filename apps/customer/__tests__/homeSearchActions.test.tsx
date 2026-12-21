import { fireEvent, render } from '@testing-library/react-native';
import { useLanguageStore } from '../src/features/language/store';
import { translateCopy } from '../src/features/language/translate';
import { HomeSearchActions } from '../src/screens/home/top-header/HomeSearchActions';
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 20, left: 0, right: 0 }) }));
beforeEach(() => useLanguageStore.setState({ locale: 'en', chosen: false, revision: 0, dirty: false, pendingOwner: null }));
it('opens Wishlist and switches the app language immediately from the English/Kannada picker', async () => {
  const view = await render(<HomeSearchActions />);
  await fireEvent.press(view.getByRole('button', { name: translateCopy('Wishlist') }));
  expect(mockNavigate).toHaveBeenCalledWith('Wishlist');
  expect(view.queryByText('English')).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: translateCopy('App language') }));
  for (const name of ['English', 'Kannada']) expect(view.getByRole('radio', { name })).toBeTruthy();
  expect(view.queryByRole('radio', { name: 'Tulu' })).toBeNull();
  expect(view.queryByRole('radio', { name: 'Hindi' })).toBeNull();
  expect(view.getByRole('radio', { name: 'English' })).toHaveProp('accessibilityState', { checked: true });
  await fireEvent.press(view.getByRole('radio', { name: 'Kannada' }));
  expect(view.queryByText('Choose language')).toBeNull();
  expect(useLanguageStore.getState().locale).toBe('kn');
  // Changing language updates both trusted UI copy and product content.
  expect(view.getByRole('button', { name: translateCopy('Wishlist') })).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: translateCopy('App language') }));
  expect(view.getByRole('radio', { name: 'Kannada' })).toHaveProp('accessibilityState', { checked: true });
  await fireEvent.press(view.getByRole('button', { name: translateCopy('Close language options') }));
  expect(view.queryByText('Choose language')).toBeNull();
});

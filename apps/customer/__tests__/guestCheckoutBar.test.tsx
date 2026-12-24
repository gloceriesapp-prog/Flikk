import { fireEvent, render } from '@testing-library/react-native';
import { GuestCheckoutBar } from '../src/screens/cart/components/GuestCheckoutBar';
import { actionColors } from '../src/theme/tokens';
jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));
it('shows a full-width pink sign-in action and preserves its callback', async () => {
  const onProceed = jest.fn();
  const view = await render(<GuestCheckoutBar onProceed={onProceed} />);
  expect(view.getByText('Almost there')).toBeTruthy();
  const button = view.getByRole('button', { name: 'Proceed with phone number' });
  expect(button).toHaveStyle({ backgroundColor: actionColors.fill, width: '100%', minHeight: 54 });
  expect(typeof button.props.style).not.toBe('function');
  await fireEvent.press(button);
  expect(onProceed).toHaveBeenCalledTimes(1);
});

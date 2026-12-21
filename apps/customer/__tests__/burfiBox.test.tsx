jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render } from '@testing-library/react-native';
import { BurfiBoxSection } from '../src/screens/home/sweets/burfi-box/BurfiBoxSection';

it('shows six samples in a three-column chocolate frame', async () => {
  const view = await render(<BurfiBoxSection />);
  expect(view.getByRole('header', { name: 'The Burfi Box' })).toBeTruthy();
  expect(view.getByText('Pick a square, any square')).toBeTruthy();
  const cards = view.getAllByTestId(/^burfi-(coconut|kesar|rose|mango|pista|pancharatna)$/);
  expect(cards).toHaveLength(6);
  for (const card of cards) expect(card.props.style.width).toBe('33.333333%');
  for (const button of view.getAllByRole('button', { name: /sample product, not available to order/ })) expect(button).toBeDisabled();
});
it('opens and dismisses the full burfi preview', async () => {
  const view = await render(<BurfiBoxSection />);
  await fireEvent.press(view.getByRole('button', { name: 'See all burfi' }));
  expect(view.getByRole('button', { name: 'Close burfi collection' })).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Close burfi collection' }));
  expect(view.queryByRole('button', { name: 'Close burfi collection' })).toBeNull();
});

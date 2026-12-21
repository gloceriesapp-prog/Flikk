jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render, within } from '@testing-library/react-native';
import { KajuRoyaleSection } from '../src/screens/home/sweets/kaju-royale/KajuRoyaleSection';

it('shows the cream sample cards and burgundy collection without making samples orderable', async () => {
  const view = await render(<KajuRoyaleSection />);
  expect(view.getByText('Kaju Royale')).toBeTruthy();
  expect(view.getByText('Cashew classics, handmade')).toBeTruthy();
  expect(view.getByText('Sample collection · coming soon')).toBeTruthy();
  const addButtons = view.getAllByRole('button', {
    name: /sample product, not available to order/,
  });
  expect(addButtons).toHaveLength(4);
  for (const button of addButtons) expect(button).toBeDisabled();
});
it('changes the selected pack and its price without changing other cards', async () => {
  const view = await render(<KajuRoyaleSection />);
  const barfi = within(view.getByTestId('preview-kaju-barfi'));
  expect(barfi.getByText('₹350')).toBeTruthy();
  await fireEvent.press(view.getByRole('radio', { name: 'Kaju Barfi, 500g' }));
  expect(barfi.getByText('₹700')).toBeTruthy();
  expect(
    view.getByRole('radio', { name: 'Kaju Barfi, 500g' }).props.accessibilityState.checked,
  ).toBe(true);
  expect(within(view.getByTestId('preview-kaju-kesar')).getByText('₹375')).toBeTruthy();
  await fireEvent.press(view.getByRole('radio', { name: 'Kaju Barfi, 1kg' }));
  expect(barfi.getByText('₹1400')).toBeTruthy();
});
it('lets See all expand the same preview collection and return to the rail', async () => {
  const view = await render(<KajuRoyaleSection />);
  await fireEvent.press(view.getByRole('button', { name: /See all/ }));
  expect(view.getByTestId('kaju-preview-grid')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: /Show less/ }));
  expect(view.queryByTestId('kaju-preview-grid')).toBeNull();
});

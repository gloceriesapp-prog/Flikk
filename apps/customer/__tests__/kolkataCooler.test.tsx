jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render, within } from '@testing-library/react-native';
import { KolkataCoolerSection } from '../src/screens/home/sweets/kolkata-cooler/KolkataCoolerSection';

it('shows the chilled collection with three arched sample cards', async () => {
  const view = await render(<KolkataCoolerSection />);
  expect(view.getByRole('header', { name: 'Kolkata Cooler' })).toBeTruthy();
  expect(view.getByText('Soft, spongy, served chilled')).toBeTruthy();
  expect(view.getAllByText('CHILLED')).toHaveLength(3);
  expect(view.getAllByTestId(/^cooler-(rasgulla|rasmalai|gulab-jamun)$/)).toHaveLength(3);
  for (const button of view.getAllByRole('button', { name: /sample product, not available to order/ })) expect(button).toBeDisabled();
});
it('updates piece counts and display prices independently, then cycles back', async () => {
  const view = await render(<KolkataCoolerSection />);
  const rasgulla = within(view.getByTestId('cooler-rasgulla'));
  for (const [pieces, price] of [[2, 90], [4, 180], [6, 270]] as const) {
    expect(rasgulla.getByText(`₹${price}`)).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: `Rasgulla, change pack, ${pieces} pieces` }));
  }
  expect(rasgulla.getByText('₹90')).toBeTruthy();
  expect(within(view.getByTestId('cooler-gulab-jamun')).getByText('₹80')).toBeTruthy();
});

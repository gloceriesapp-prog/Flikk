jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render, within } from '@testing-library/react-native';
import { JalebiJunctionSection } from '../src/screens/home/sweets/jalebi-junction/JalebiJunctionSection';

it('shows the orange collection with three cream sample cards and non-orderable samples', async () => {
  const view = await render(<JalebiJunctionSection />);
  expect(view.getByRole('header', { name: 'Jalebi Junction' })).toBeTruthy();
  expect(view.getByText('Crisp, golden, dripping syrup')).toBeTruthy();
  expect(view.getAllByTestId(/^jalebi-preview-(jalebi|jahangir|badusha)$/)).toHaveLength(3);
  for (const button of view.getAllByRole('button', {
    name: /sample product, not available to order/,
  }))
    expect(button).toBeDisabled();
});
it('cycles pack sizes with matching display prices independently for each card', async () => {
  const view = await render(<JalebiJunctionSection />);
  const jalebi = within(view.getByTestId('jalebi-preview-jalebi'));
  for (const [grams, price] of [
    [250, 105],
    [500, 210],
    [1000, 420],
  ] as const) {
    await fireEvent.press(view.getByRole('radio', { name: `Jalebi, ${grams} grams` }));
    expect(jalebi.getByText(`₹${price}`)).toBeTruthy();
    expect(
      view.getByRole('radio', { name: `Jalebi, ${grams} grams` }).props.accessibilityState.checked,
    ).toBe(true);
    expect(jalebi.getByText('₹42/100g')).toBeTruthy();
  }
  await fireEvent.press(view.getByRole('radio', { name: 'Jalebi, 250 grams' }));
  expect(jalebi.getByText('₹105')).toBeTruthy();
  expect(within(view.getByTestId('jalebi-preview-jahangir')).getByText('₹110')).toBeTruthy();
});

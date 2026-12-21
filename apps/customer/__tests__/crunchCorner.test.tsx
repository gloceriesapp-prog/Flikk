jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render, within } from '@testing-library/react-native';
import { CrunchCornerSection } from '../src/screens/home/sweets/crunch-corner/CrunchCornerSection';
import { packetPath } from '../src/screens/home/sweets/crunch-corner/CrunchArtwork';

it('shows the three packet cards and the custom decorative footer', async () => {
  const view = await render(<CrunchCornerSection />);
  expect(view.getByRole('header', { name: 'Crunch Corner' })).toBeTruthy();
  expect(view.getByText('Because sweet needs salty')).toBeTruthy();
  expect(view.getByTestId('crunch-footer-art')).toBeTruthy();
  for (const name of ['Sev', 'Khara Kaddi', 'Corn Mix']) expect(view.queryByText(name)).toBeNull();
  for (const id of ['crunch-kodubale', 'crunch-chakli', 'crunch-kadle'])
    expect(view.getByTestId(id)).toBeTruthy();
  for (const button of view.getAllByRole('button', {
    name: /sample product, not available to order/,
  }))
    expect(button).toBeDisabled();
});
it('cycles sample packs while preserving the other card prices', async () => {
  const view = await render(<CrunchCornerSection />);
  const card = within(view.getByTestId('crunch-kodubale'));
  for (const [grams, price] of [
    [250, 100],
    [500, 200],
    [1000, 400],
  ] as const) {
    expect(card.getByText(`₹${price}`)).toBeTruthy();
    await fireEvent.press(
      view.getByRole('button', { name: `Kodubale, change pack, ${grams} grams` }),
    );
  }
  expect(card.getByText('₹100')).toBeTruthy();
  expect(within(view.getByTestId('crunch-chakli')).getByText('₹100')).toBeTruthy();
});
it.each([135, 188])('draws a closed packet outline at %sdp', (width) => {
  const path = packetPath(width, 260);
  expect(path).toContain(`L${width} 0V242`);
  expect(path).toMatch(/Z$/);
  expect(path).not.toMatch(/NaN|undefined/);
});

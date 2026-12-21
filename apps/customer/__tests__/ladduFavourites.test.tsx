jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ copy: {} }) }));
import { fireEvent, render, within } from '@testing-library/react-native';
import { LadduFavouritesSection } from '../src/screens/home/sweets/laddu-favourites/LadduFavouritesSection';

jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));

it('shows the shared heading and a horizontal row of six laddu samples', async () => {
  const view = await render(<LadduFavouritesSection />);
  expect(view.getByText('Laddu Favourites')).toBeTruthy();
  expect(view.getByText('Little rounds of happiness')).toBeTruthy();
  const rail = view.getByTestId('laddu-product-rail');
  expect(rail.props.horizontal).toBe(true);
  expect(within(rail).getAllByTestId(/^laddu-card-/)).toHaveLength(6);
  for (const button of within(rail).getAllByRole('button', { name: /sample product, not available to order/ })) expect(button).toBeDisabled();
});
it('opens the full laddu preview from See all and closes it', async () => {
  const view = await render(<LadduFavouritesSection />);
  await fireEvent.press(view.getByRole('button', { name: 'See all' }));
  expect(view.getAllByTestId(/^laddu-collection-card-/)).toHaveLength(6);
  await fireEvent.press(view.getByRole('button', { name: 'Close laddu collection' }));
  expect(view.queryByRole('button', { name: 'Close laddu collection' })).toBeNull();
});

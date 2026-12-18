import { render } from '@testing-library/react-native';
import { SendView } from '../src/screens/home/app-tiles/views/send/SendView';

jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (select: (state: object) => unknown) => select({ location: { addressLabel: 'Kaup Main Road, Udupi', city: 'Kaup' } }),
}));

it('lays out the Send page: hero, route card, services, steps, ideas, promos and sign-off', async () => {
  const view = await render(<SendView />);
  for (const text of ['Pick it up.', 'Where is your pickup?', 'Where is your drop?', 'What can we do?', 'Introducing Buy for me', 'What people send', 'More from Send', 'anywhere in Udupi.'])
    expect(view.getByText(text)).toBeTruthy();
  // Booking is not live: every promo says so.
  expect(view.getAllByText('Coming soon').length).toBeGreaterThan(0);
});

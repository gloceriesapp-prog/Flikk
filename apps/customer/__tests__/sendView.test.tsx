import { render } from '@testing-library/react-native';
import { SendView } from '../src/screens/home/app-tiles/views/send/SendView';
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useNavigation: () => ({ navigate: jest.fn() }) }));

jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));
jest.mock('../src/store/useLocationStore', () => ({
  useLocationStore: (select: (state: object) => unknown) => select({ location: { addressLabel: 'Kaup Main Road, Udupi', city: 'Kaup' } }),
}));

it('shows portrait actions, four item shortcuts and the footer without the removed sections', async () => {
  const view = await render(<SendView />);
  for (const text of ["Pick, drop or shop. We've got it.", 'Where to pick up?', 'Where to drop off?', 'Send a parcel', 'Receive a parcel', 'What do you need?', 'How it works', 'Add locations', 'Choose your parcel', 'Track your delivery', 'Documents', 'Food', 'Keys', 'Gifts', 'anywhere in Udupi.'])
    expect(view.getByText(text)).toBeTruthy();
  for (const text of ['What can we do?', 'Quick picks', 'How to prepare your parcel', 'What people send', 'More from Send', 'Pick what you need moved'])
    expect(view.queryByText(text)).toBeNull();
});

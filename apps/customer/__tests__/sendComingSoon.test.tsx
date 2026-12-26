import { Alert } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SendServices } from '../src/screens/home/app-tiles/views/send/SendServices';
import { SendRoutePlanner } from '../src/screens/home/app-tiles/views/send/SendRoutePlanner';
import { useSendRouteStore } from '../src/features/send-route/store';

// Parcels cannot be ordered yet: nothing in Send may lead towards checkout.
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('../src/store/useAuthStore', () => ({ useAuthStore: { getState: () => ({ sessionEpoch: 4 }) } }));
jest.mock('../src/components/AppImage', () => ({ AppImage: () => null }));

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
beforeEach(() => { mockNavigate.mockClear(); alert.mockClear(); useSendRouteStore.getState().clear(); });

it.each(['Send a parcel', 'Receive a parcel', 'Documents'])('%s says coming soon and goes nowhere', async (name) => {
  const view = await render(<SendServices />);
  await fireEvent.press(view.getByRole('button', { name }));
  expect(alert).toHaveBeenCalledWith('Glo Send', 'Pickup and drop booking is coming soon.');
  expect(mockNavigate).not.toHaveBeenCalled();
});

it('offers no way to payment even with a route already filled in', async () => {
  const store = useSendRouteStore.getState();
  store.confirm(store.begin('pickup', 4), { latitude: 13, longitude: 74, addressLabel: 'Sender' }, 4);
  store.confirm(store.begin('drop', 4), { latitude: 14, longitude: 74, addressLabel: 'Recipient' }, 4);
  const view = await render(<SendRoutePlanner />);
  expect(view.queryByRole('button', { name: 'Continue to payment' })).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Where to pick up?' }));
  expect(alert).toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
});

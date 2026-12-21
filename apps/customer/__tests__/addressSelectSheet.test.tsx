import { Alert } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { AddressSelectSheet } from '../src/screens/cart/components/AddressSelectSheet';
import type { ApiAddress } from '../src/api/addresses';
jest.mock('../src/features/delivery-address/mapAddress', () => ({ mapAddressLabel: (address: { map_address: string }) => address.map_address }));
beforeEach(()=>jest.spyOn(Alert,'alert').mockImplementation((_title,_message,buttons)=>{buttons?.[0]?.onPress?.();}));
afterEach(()=>jest.restoreAllMocks());
const address: ApiAddress = { id: 'home', label: 'Home', line1: 'Flat 12', landmark: null, recipient_name: 'Customer', recipient_phone: '1234567890', delivery_instructions: null, latitude: 13.3, longitude: 74.7, map_address: 'Katapady, Udupi', is_default: true };
const props = () => ({ visible: true, addresses: [address], selectedId: address.id, selectingId: null, onClose: jest.fn(), onSelect: jest.fn(), onAddNew: jest.fn() });
test('shows the delivery-location cards and selects the actual saved address', async () => {
  const actions = props(); const view = await render(<AddressSelectSheet {...actions} />);
  expect(view.getByRole('header', { name: 'Select delivery location' })).toBeTruthy();
  expect(view.getByText('Flat 12, Katapady, Udupi')).toBeTruthy();
  expect(view.getByText('Customer, 1234567890')).toBeTruthy(); expect(view.queryByText('Selected')).toBeNull();
  expect(view.queryByRole('button', { name: 'More options for Home' })).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Deliver to Home' }));
  expect(actions.onSelect).toHaveBeenCalledWith(address.id);
});
test('adds a new address without selecting a saved address', async () => {
  const actions = props(); const view = await render(<AddressSelectSheet {...actions} />);
  await fireEvent.press(view.getByRole('button', { name: 'Add new address' }));
  expect(actions.onAddNew).toHaveBeenCalledTimes(1); expect(actions.onSelect).not.toHaveBeenCalled();
});
test('prevents duplicate selection and add actions while switching addresses', async () => {
  const actions = props(); const view = await render(<AddressSelectSheet {...actions} selectingId="home" />);
  await fireEvent.press(view.getByRole('button', { name: 'Deliver to Home' }));
  await fireEvent.press(view.getByRole('button', { name: 'Add new address' }));
  expect(actions.onSelect).not.toHaveBeenCalled(); expect(actions.onAddNew).not.toHaveBeenCalled();
});

test('edits an address without selecting it or placing an order', async () => {
  const actions = { ...props(), onEdit: jest.fn() };
  const view = await render(<AddressSelectSheet {...actions} />);
  await fireEvent.press(view.getByRole('button', { name: 'Edit Home address' }));
  expect(actions.onEdit).toHaveBeenCalledWith(address);
  expect(actions.onSelect).not.toHaveBeenCalled();
});
test('keeps edit and dismissal locked during a pending selection', async () => {
  const actions = { ...props(), onEdit: jest.fn() };
  const view = await render(<AddressSelectSheet {...actions} selectingId="home" />);
  await fireEvent.press(view.getByRole('button', { name: 'Edit Home address' }));
  await fireEvent.press(view.getByRole('button', { name: 'Close' }));
  expect(actions.onEdit).not.toHaveBeenCalled();
  expect(actions.onClose).not.toHaveBeenCalled();
});
test('shows an honest empty state and allows closing without changing address', async () => {
  const actions = props();
  const view = await render(<AddressSelectSheet {...actions} addresses={[]} />);
  expect(view.getByText('No saved addresses yet. Add a delivery address to continue.')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Close' }));
  expect(actions.onClose).toHaveBeenCalledTimes(1);
  expect(actions.onSelect).not.toHaveBeenCalled();
});

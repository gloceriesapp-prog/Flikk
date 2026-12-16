import { fireEvent, render } from '@testing-library/react-native';
import { MapDeliveryPanel } from '../src/screens/location/components/MapDeliveryPanel';
const props = () => ({ coverage: 'available' as const, title: 'Delivery building', address: 'Udupi, Karnataka', disabled: false, busy: false, addressFailed: false, addressBook: true, onConfirm: jest.fn(), onSearch: jest.fn(), onRetry: jest.fn() });
it('adds receiver details only after confirming an available address', async () => {
  const actions = props(); const view = await render(<MapDeliveryPanel {...actions} distance="2 km" />);
  expect(view.getByText('Pin is 2 km away from your current location')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Add address details' }));
  expect(actions.onConfirm).toHaveBeenCalledTimes(1);
});
it('offers search instead of confirmation outside coverage', async () => {
  const actions = props(); const view = await render(<MapDeliveryPanel {...actions} coverage="unavailable" disabled />);
  expect(view.getByText('Sorry, we’re not here yet')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', { name: 'Search for your location' }));
  expect(actions.onSearch).toHaveBeenCalledTimes(1); expect(actions.onConfirm).not.toHaveBeenCalled();
});
it('retries a network error without claiming the address is outside coverage', async () => {
  const actions = props(); const view = await render(<MapDeliveryPanel {...actions} coverage="error" disabled />);
  expect(view.queryByText('Sorry, we’re not here yet')).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Retry location check' }));
  expect(actions.onRetry).toHaveBeenCalledTimes(1); expect(actions.onConfirm).not.toHaveBeenCalled();
});
it('blocks confirmation while coverage is pending or confirmation is in progress', async () => {
  const actions = props(); const view = await render(<MapDeliveryPanel {...actions} coverage="checking" disabled />);
  await fireEvent.press(view.getByTestId('map-confirm-action')); expect(actions.onConfirm).not.toHaveBeenCalled();
  await view.rerender(<MapDeliveryPanel {...actions} busy />);
  await fireEvent.press(view.getByTestId('map-confirm-action')); expect(actions.onConfirm).not.toHaveBeenCalled();
});

it('keeps the address subtitle to one readable line and the primary action blue', async () => {
  const actions = props(); const view = await render(<MapDeliveryPanel {...actions} />);
  expect(view.getByText('Udupi, Karnataka').props.numberOfLines).toBe(1);
  expect(view.getByRole('button', { name: 'Add address details' })).toHaveStyle({ backgroundColor: '#155DFC' });
});

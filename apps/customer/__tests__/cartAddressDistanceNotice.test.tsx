import { act, render } from '@testing-library/react-native';
import type { ApiAddress } from '../src/api/addresses';
import { CartAddressDistanceNotice } from '../src/screens/cart/components/CartAddressDistanceNotice';
import { getLiveDeviceFix } from '../src/location/deviceLocation';

jest.mock('../src/screens/location/selection/useAddressDistanceFix', () => ({ useAddressDistanceFix: () => null }));
jest.mock('../src/location/deviceLocation', () => ({ getLiveDeviceFix: jest.fn() }));
jest.mock('../src/location/geocoding', () => ({ distanceKm: (a: {latitude:number}, b: {latitude:number}) => Math.abs(a.latitude - b.latitude) * 111.2 }));
const address = { latitude: 13.22, longitude: 74.7 } as ApiAddress;
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000);
  jest.mocked(getLiveDeviceFix).mockReturnValue({ latitude: 13.2, longitude: 74.7, accuracy: 10, timestamp: Date.now() });
});
afterEach(() => jest.useRealTimers());

it('shows the actual distance above a far saved address and hides nearby or missing addresses', async () => {
  const view = await render(<CartAddressDistanceNotice address={address} />);
  expect(view.getByText('Your address is 2.2 km away from your location')).toBeTruthy();
  await view.rerender(<CartAddressDistanceNotice address={{...address, latitude: 13.2}} />);
  expect(view.queryByTestId('cart-address-distance')).toBeNull();
  await view.rerender(<CartAddressDistanceNotice address={null} />);
  expect(view.queryByTestId('cart-address-distance')).toBeNull();
});

it('shows a real long distance rather than a capped saved-address badge', async () => {
  const view = await render(<CartAddressDistanceNotice address={{...address, latitude: 26}} />);
  expect(view.getByText('Your address is 1423.4 km away from your location')).toBeTruthy();
});

it('expires an old fix and hides an unavailable or inaccurate live position', async () => {
  const view = await render(<CartAddressDistanceNotice address={address} />);
  await act(() => jest.advanceTimersByTime(20_000));
  expect(view.queryByTestId('cart-address-distance')).toBeNull();
  jest.mocked(getLiveDeviceFix).mockReturnValue({ latitude: 13.2, longitude: 74.7, accuracy: 200, timestamp: Date.now() });
  await view.rerender(<CartAddressDistanceNotice address={address} />);
  expect(view.queryByTestId('cart-address-distance')).toBeNull();
  jest.mocked(getLiveDeviceFix).mockReturnValue(null);
  await view.rerender(<CartAddressDistanceNotice address={address} />);
  expect(view.queryByTestId('cart-address-distance')).toBeNull();
});

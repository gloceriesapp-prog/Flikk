import { Alert } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SendRouteCard } from '../src/screens/home/app-tiles/views/send/SendRouteCard';

jest.mock('../src/components/AppIcon', () => ({ AppIcon: () => null }));

it('starts with explicit pickup and drop prompts and explains preview availability on tap', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const view = await render(<SendRouteCard />);
  expect(view.getByText('Where is your pickup?')).toBeTruthy();
  expect(view.getByText('Where is your drop?')).toBeTruthy();
  const swap = view.getByRole('button', {name:'Swap pickup and drop addresses'});
  expect(swap.props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(view.getByRole('button', {name:'Where is your pickup?'}));
  expect(alert).toHaveBeenCalledWith('Glo Send', 'Pickup and drop booking is coming soon.');
  alert.mockRestore();
});

it('keeps pickup and drop actions separate and enables swap only for a complete selectable route', async () => {
  const pickup = jest.fn(), drop = jest.fn(), swap = jest.fn();
  const props = {pickupAddress:'  Kaup Main Road  ', onPickupPress:pickup, onDropPress:drop, onSwap:swap};
  const view = await render(<SendRouteCard {...props} />);
  expect(view.getByText('Kaup Main Road')).toBeTruthy();
  await fireEvent.press(view.getByRole('button', {name:'Change pickup address'}));
  await fireEvent.press(view.getByRole('button', {name:'Where is your drop?'}));
  expect(pickup).toHaveBeenCalledTimes(1);
  expect(drop).toHaveBeenCalledTimes(1);
  await fireEvent.press(view.getByRole('button', {name:'Swap pickup and drop addresses'}));
  expect(swap).not.toHaveBeenCalled();
  await view.rerender(<SendRouteCard {...props} dropAddress="Udupi Market" />);
  await fireEvent.press(view.getByRole('button', {name:'Swap pickup and drop addresses'}));
  expect(swap).toHaveBeenCalledTimes(1);
  await view.rerender(<SendRouteCard {...props} dropAddress="   " />);
  expect(view.getByText('Where is your drop?')).toBeTruthy();
  expect(view.getByRole('button', {name:'Swap pickup and drop addresses'}).props.accessibilityState.disabled).toBe(true);
});

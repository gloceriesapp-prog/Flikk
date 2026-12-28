import { render, within } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { DeliveryHeading } from '../src/screens/home/components/DeliveryHeading';

it('keeps the normal delivery heading and hides demand by default', async () => {
  const view = await render(<DeliveryHeading minutes={29} light />);
  expect(view.queryByLabelText('High demand')).toBeNull();
  expect(view.getByLabelText('Just 29 mins away')).toBeTruthy();
});

it('shows the minutes straight away, with no intro, and responds to the toggle', async () => {
  const view = await render(<DeliveryHeading minutes={29} light highDemand />);
  expect(view.getByText('Just 29 mins away')).toBeTruthy();
  expect(view.queryByText(/Anyday/)).toBeNull();
  expect(view.getByLabelText('High demand')).toBeTruthy();
  await view.rerender(<DeliveryHeading minutes={29} light highDemand={false} />);
  expect(view.queryByLabelText('High demand')).toBeNull();
  await view.rerender(<DeliveryHeading minutes={31} light highDemand />);
  expect(view.getByLabelText('Just 31 mins away')).toBeTruthy();
});


it('fits the full Android ETA beside the status badge', async () => {
  const originalOS = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
  try {
    const view = await render(<DeliveryHeading minutes={29} light highDemand />);
    expect(view.getByLabelText('High demand')).toBeTruthy();
    expect(view.getByTestId('home-delivery-status-row')).toHaveStyle({ flexDirection: 'row', flexWrap: 'nowrap' });
    expect(view.getByTestId('home-delivery-estimate')).toHaveStyle({ flexShrink: 1, minWidth: 0 });
    expect(view.getByText('Just 29 mins away')).toHaveProp('adjustsFontSizeToFit', true);
    expect(view.getByText('Just 29 mins away')).toHaveProp('minimumFontScale', 0.75);
    expect(view.getByLabelText('Just 29 mins away')).toBeTruthy();
    // A second status stays visible without squeezing ETA + demand off the row.
    await view.rerender(<DeliveryHeading minutes={29} light highDemand rainNearby />);
    expect(within(view.getByTestId('home-delivery-status-row')).getByLabelText('High demand')).toBeTruthy();
    expect(within(view.getByTestId('home-delivery-status-row')).queryByLabelText('Rain nearby')).toBeNull();
    expect(view.getByLabelText('Rain nearby')).toBeTruthy();
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
  }
});

it.each(['ios', 'android'] as const)('keeps the full changing ETA on one fitted line on %s', async platform => {
  const originalOS = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
  try {
    const view = await render(<DeliveryHeading minutes={45} maxMinutes={60} light highDemand />);
    const label = view.getByText('Just 45–60 mins away');
    expect(label).toHaveProp('adjustsFontSizeToFit', true);
    expect(label).toHaveProp('numberOfLines', 1);
    // The label uses the available native text layout, not a fixed width.
    expect(label.props.style).not.toEqual(expect.arrayContaining([expect.objectContaining({ width: expect.any(Number) })]));
    await view.rerender(<DeliveryHeading minutes={120} light highDemand />);
    expect(view.getByText('Just 120 mins away')).toHaveProp('adjustsFontSizeToFit', true);
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
  }
});

import { render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { DeliveryHeading } from '../src/screens/home/components/DeliveryHeading';

it('keeps the normal delivery heading and hides demand by default', async () => {
  const view = await render(<DeliveryHeading minutes={29} light />);
  expect(view.queryByLabelText('High demand')).toBeNull();
  expect(view.getByLabelText('29 minutes')).toBeTruthy();
});

it('shows the minutes straight away, with no intro, and responds to the toggle', async () => {
  const view = await render(<DeliveryHeading minutes={29} light highDemand />);
  expect(view.getByText('29 minutes')).toBeTruthy();
  expect(view.queryByText(/Anyday/)).toBeNull();
  expect(view.getByLabelText('High demand')).toBeTruthy();
  await view.rerender(<DeliveryHeading minutes={29} light highDemand={false} />);
  expect(view.queryByLabelText('High demand')).toBeNull();
  await view.rerender(<DeliveryHeading minutes={31} light highDemand />);
  expect(view.getByLabelText('31 minutes')).toBeTruthy();
});


const onAndroid = async (run: () => Promise<void>) => {
  const originalOS = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
  try { await run(); } finally { Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS }); }
};

it('fits the full Android ETA on one line', () => onAndroid(async () => {
  const view = await render(<DeliveryHeading minutes={29} light highDemand />);
  expect(view.getByTestId('home-delivery-status-row')).toHaveStyle({ flexDirection: 'row', flexWrap: 'nowrap' });
  expect(view.getByTestId('home-delivery-estimate')).toHaveStyle({ flexShrink: 1, minWidth: 0 });
  expect(view.getByText('29 minutes')).toHaveProp('adjustsFontSizeToFit', true);
  expect(view.getByText('29 minutes')).toHaveProp('minimumFontScale', 0.75);
}));

it.each([
  [{ highDemand: true }, 'High demand, may take longer'],
  [{ rainNearby: true }, 'Rain nearby, may take longer'],
  [{ highDemand: true, rainNearby: true }, 'Rain and high demand'],
])('says why on one Android line, without badges: %j', (props, line) => onAndroid(async () => {
  const view = await render(<DeliveryHeading minutes={29} light {...props} />);
  expect(view.getByText(line)).toHaveProp('numberOfLines', 1);
  expect(view.getByText('29 minutes')).toBeTruthy();
  expect(view.queryByLabelText('High demand')).toBeNull();
  expect(view.queryByLabelText('Rain nearby')).toBeNull();
}));

it.each([
  ['on_hold', 'Delivery is on hold', 'Check back later'],
  ['unavailable', 'Delivery is currently', 'Unavailable'],
] as const)('shows two Android lines and no estimate when %s', (status, first, second) => onAndroid(async () => {
  const view = await render(<DeliveryHeading minutes={29} light status={status} />);
  expect(view.getByText(first)).toHaveProp('numberOfLines', 1);
  expect(view.getByText(second)).toHaveProp('numberOfLines', 1);
  expect(view.queryByText('29 minutes')).toBeNull();
}));


it.each(['ios', 'android'] as const)('keeps the full changing ETA on one fitted line on %s', async platform => {
  const originalOS = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
  try {
    const view = await render(<DeliveryHeading minutes={45} maxMinutes={60} light highDemand />);
    const label = view.getByText('45–60 minutes');
    expect(label).toHaveProp('adjustsFontSizeToFit', true);
    expect(label).toHaveProp('numberOfLines', 1);
    // The label uses the available native text layout, not a fixed width.
    expect(label.props.style).not.toEqual(expect.arrayContaining([expect.objectContaining({ width: expect.any(Number) })]));
    await view.rerender(<DeliveryHeading minutes={120} light highDemand />);
    expect(view.getByText('120 minutes')).toHaveProp('adjustsFontSizeToFit', true);
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
  }
});

it.each([['android', true], ['ios', false]] as const)('puts "Get it in" over the minutes on %s only: %s', async (platform, shown) => {
  const originalOS = Platform.OS;
  Object.defineProperty(Platform, 'OS', { configurable: true, value: platform });
  try {
    const view = await render(<DeliveryHeading minutes={29} light />);
    expect(view.queryByText('Get it in') !== null).toBe(shown);
  } finally {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
  }
});

import { act, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SendBackground, useSendBackgroundLayout } from '../src/screens/home/app-tiles/views/send/SendBackground';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));
afterEach(() => useSendBackgroundLayout.setState({ bodyHeight: 420 }));

it('draws matching header and content slices of the exact five-stop gradient', async () => {
  useSendBackgroundLayout.setState({ bodyHeight: 400 });
  const view = await render(<SendBackground offset={120} headerHeight={100} />);
  const gradient = view.getByTestId('send-continuous-background');
  expect(gradient.props).toMatchObject({ colors: ['#FFF1DF', '#FFBB79', '#EF772E', '#FFBB79', '#FFFFFF'], locations: [0, 0.38, 0.62, 0.77, 1] });
  expect(StyleSheet.flatten(gradient.props.style)).toMatchObject({ top: -120, height: 520 });
  await view.rerender(<SendBackground offset={20} headerHeight={100} />);
  expect(StyleSheet.flatten(view.getByTestId('send-continuous-background').props.style)).toMatchObject({ top: -20, height: 520 });
  await act(() => useSendBackgroundLayout.getState().setBodyHeight(450));
  expect(StyleSheet.flatten(view.getByTestId('send-continuous-background').props.style).height).toBe(570);
});

it('ignores invalid and repeated layout measurements', () => {
  const changed = jest.fn();
  const unsubscribe = useSendBackgroundLayout.subscribe(changed);
  const setHeight = useSendBackgroundLayout.getState().setBodyHeight;
  setHeight(NaN); setHeight(0); setHeight(-1);
  setHeight(400.1); setHeight(400.2);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(useSendBackgroundLayout.getState().bodyHeight).toBe(401);
  unsubscribe();
});

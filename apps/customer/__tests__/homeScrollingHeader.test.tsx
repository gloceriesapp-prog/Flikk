import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { HomeScrollingHeader } from '../src/screens/home/top-header/HomeScrollingHeader';
import { TopHeaderScrollContext } from '../src/screens/home/top-header/topHeaderScroll';
import type { SharedValue } from 'react-native-reanimated';

jest.mock('../src/screens/home/top-header/AppTopHeader', () => ({ AppTopHeader: () => null }));
jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => ({ useHeaderTint: () => ({ value: '#0C1413' }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true, default: { View: jest.requireActual('react-native').View },
  useAnimatedStyle: (factory: () => unknown) => factory(),
}));

it('moves a stable native header out while passing empty-space taps through', async () => {
  const scroll = { value: 0 } as SharedValue<number>;
  const measure = jest.fn();
  const screen = () => <TopHeaderScrollContext.Provider value={scroll}>
    <HomeScrollingHeader top={24} height={190} onLayout={measure} />
  </TopHeaderScrollContext.Provider>;
  const view = await render(screen());
  const movingStyle = () => StyleSheet.flatten(view.getByTestId('home-moving-header').props.style);
  const windowStyle = () => StyleSheet.flatten(view.getByTestId('home-header-window').props.style);
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
  expect(windowStyle().height).toBe(190);
  expect(view.getByTestId('home-header-window').props.collapsable).toBe(false);
  expect(view.getByTestId('home-moving-header').props.collapsable).toBe(false);
  await fireEvent(view.getByTestId('home-moving-header'), 'layout', { nativeEvent: { layout: { height: 190 } } });
  expect(measure).toHaveBeenCalledTimes(1);
  for (const y of [240, 220, 195]) {
    scroll.value = y;
    await view.rerender(screen());
    expect(movingStyle().transform).toEqual([{ translateY: -190 }]);
    expect(windowStyle().height).toBe(190);
    expect(windowStyle().position).toBe('absolute');
  }
  scroll.value = 0;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
  expect(windowStyle().height).toBe(190);
  scroll.value = 90;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: -90 }]);
  expect(windowStyle().height).toBe(190);
  expect(view.getByTestId('home-header-window').props.pointerEvents).toBe('box-none');
  expect(view.getByTestId('home-moving-header').props.pointerEvents).toBe('box-none');
  scroll.value = -20;
  await view.rerender(screen());
  expect(movingStyle().transform).toEqual([{ translateY: 0 }]);
});

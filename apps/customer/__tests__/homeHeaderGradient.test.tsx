import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { HOME_TAB_PALETTES } from '../src/screens/home/header-theme/homeHeaderPalette';
import { HomeHeaderGradient } from '../src/screens/home/header-theme/HomeHeaderGradient';
import { CategoryRowGradient } from '../src/screens/home/header-theme/CategoryRowGradient';
import { HOME_HEADER_COLOR, useHomeHeaderThemeStore } from '../src/screens/home/header-theme/homeHeaderTheme';

// Reject hostless animation targets so Jest cannot hide the native crash.
jest.mock('react-native-reanimated', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: () => { throw new Error('Gradient must animate a native View'); } },
    useSharedValue: (initial: number) => React.useRef({ value: initial }).current,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useDerivedValue: (factory: () => unknown) => ({ value: factory() }),
    withTiming: (value: number) => value,
    Easing: { cubic: 'cubic', out: (value: string) => value },
    ReduceMotion: { System: 'system' },
    Extrapolation: { CLAMP: 'clamp' },
    interpolate: (value: number, input: number[], output: number[]) => Math.min(output[1]!, Math.max(output[0]!, output[0]! + ((value - input[0]!) / (input[1]! - input[0]!)) * (output[1]! - output[0]!))),
  };
});
jest.mock('../src/screens/home/header-theme/useCustomHeaderTheme', () => ({ useCustomHeaderTheme: () => ({ enabled: false, imageUrl: null, topColor: null, bottomColor: null, statusStripColor: null, textMode: 'auto' }) }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: jest.requireActual('react-native').View }));

jest.mock('../src/screens/home/header-theme/homeHeaderTheme', () => {
  const actual = jest.requireActual('../src/screens/home/header-theme/homeHeaderTheme');
  return { ...actual, useHeaderTint: (deep?: boolean | 'bottom') => {
    const { color, stops } = actual.useHomeHeaderThemeStore((state: unknown) => state) as { color: string | null; stops: string[] | null };
    const colors = actual.headerColors(color ?? actual.HOME_HEADER_COLOR, stops);
    return { value: deep === 'bottom' ? colors.bottom : colors.tint };
  } };
});

beforeEach(() => { useHomeHeaderThemeStore.setState({ color: HOME_HEADER_COLOR }); });

it('paints one native surface using the shared header tint', async () => {
  const view = await render(<HomeHeaderGradient />);
  expect(StyleSheet.flatten(view.getByTestId('home-header-gradient-current').props.style).backgroundColor).toBe('#0E3C02');
  expect(view.getByTestId('home-header-sky').props).toMatchObject({ colors: ['#0E3C02', '#0D3802', '#0C3102', '#0B2B02', '#082501'], locations: [0, 0.25, 0.5, 0.75, 1], start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } });
  expect(view.queryByTestId('home-header-gradient-previous')).toBeNull();
  await act(() => useHomeHeaderThemeStore.getState().setColor('#F07AAE'));
  expect(StyleSheet.flatten(view.getByTestId('home-header-gradient-current').props.style).backgroundColor).toBe('#F07AAE');
});
it('keeps the category gradient below the solid top header', async () => {
  useHomeHeaderThemeStore.getState().setColor('#72C150');
  const view = await render(<HomeHeaderGradient />);
  expect(StyleSheet.flatten(view.getByTestId('home-header-gradient-current').props.style).backgroundColor).toBe('#72C150');
  const row = await render(<CategoryRowGradient scrollY={{ value: 0 } as never} />);
  expect(row.getByTestId('category-row-gradient').props).toMatchObject({ colors: ['#72C150', '#A6DA87', '#E5FAD6'], locations: [0, 0.45, 1] });
  await act(() => useHomeHeaderThemeStore.getState().setColor('#FDEE00'));
  expect(row.queryByTestId('category-row-gradient')).toBeNull();
});

it('keeps the Meat header one solid colour on every platform', async () => {
  useHomeHeaderThemeStore.getState().setColor(HOME_TAB_PALETTES.meat.header);
  const view = await render(<HomeHeaderGradient />);
  expect(view.queryByTestId('home-header-sky')).toBeNull();
});

it('draws the admin colours of a category, and one colour as solid', async () => {
  useHomeHeaderThemeStore.getState().setColor('#7B1F3A', ['#7B1F3A', '#3A0D1C']);
  const view = await render(<HomeHeaderGradient />);
  expect(view.getByTestId('home-header-sky').props.colors).toEqual(['#7B1F3A', '#3A0D1C']);
  await act(() => useHomeHeaderThemeStore.getState().setColor('#1A396A', ['#1A396A']));
  expect(view.queryByTestId('home-header-sky')).toBeNull();
  expect(StyleSheet.flatten(view.getByTestId('home-header-gradient-current').props.style).backgroundColor).toBe('#1A396A');
});

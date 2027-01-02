import { render } from '@testing-library/react-native';
import { HeaderSky } from '../src/screens/home/header-sky/HeaderSky';
import { SKY_SCENES } from '../src/screens/home/header-sky/skyScenes';
import { skyColourAt } from '../src/screens/home/header-sky/skyRamp';

jest.mock('react-native-reanimated', () => ({
  ...require('react-native-reanimated/mock'),
  useReducedMotion: () => false,
  useFrameCallback: () => ({ setActive: jest.fn() }),
}));
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useIsFocused: () => true }));

test('draws the chosen scene', async () => {
  const night = await render(<HeaderSky sky="night" height={200} visible />);
  expect(night.getByTestId('sky-night', { includeHiddenElements: true })).toBeTruthy();
  const day = await render(<HeaderSky sky="day" height={200} visible={false} />);
  expect(day.getByTestId('sky-day', { includeHiddenElements: true })).toBeTruthy();
});

test('both scenes fade to white under the tabs, and only night has light status icons', () => {
  expect(SKY_SCENES.night.stops[2]).toBe('#FFFFFF');
  expect(SKY_SCENES.day.stops[2]).toBe('#FFFFFF');
  expect([SKY_SCENES.night.statusBar, SKY_SCENES.day.statusBar]).toEqual(['light', 'dark']);
});

test('the header and the search row meet in the same colour, on the chosen night colours', () => {
  const { night, day } = SKY_SCENES;
  for (const scene of [night, day]) {
    expect(scene.header.colors.at(-1)).toBe(scene.row.colors[0]);
    expect(scene.row.colors[0]).toBe(scene.stops[1]);
    expect(scene.row.colors.at(-1)).toBe('#FFFFFF');
  }
  expect(night.top).toBe('#101B32');
  const points = [[0, '#101B32'], [0.6, '#254568'], [1.12, '#7CA8C7'], [1.5, '#FFFFFF']] as const;
  expect([0.6, 1.12].map(u => skyColourAt(points, u))).toEqual(['#254568', '#7CA8C7']);
  expect(night.stops[1]).toMatch(/^#[0-9A-F]{6}$/);
});

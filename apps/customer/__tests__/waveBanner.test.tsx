import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { WaveBanner } from '../src/screens/home/wave-banner/WaveBanner';

let mockWidth = 360;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ default: () => ({ width: mockWidth, height: 800, scale: 3, fontScale: 1 }) }));

const banner = { enabled: true, imageUrl: 'https://img.test/wave.webp', width: 1080, height: 405, placement: 'welcome-gifts' };

test.each([[320, 120], [360, 135], [412, 155]])('fills a %i dp screen at the picture’s own shape', async (width, height) => {
  mockWidth = width;
  const view = await render(<WaveBanner banner={banner} />);
  expect(StyleSheet.flatten(view.getByTestId('home-wave-banner').props.style)).toMatchObject({ width, height });
});

import { render, screen, fireEvent } from '@testing-library/react-native';
import { AppImage } from '../src/components/AppImage';
import { sizedImageUri } from '../src/components/media/imageSizes';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  // Exposes the requested URI so the test can read which copy was asked for.
  const Image = Object.assign(
    ({ source, onError, testID }: { source: { uri: string }; onError: (e: unknown) => void; testID?: string }) =>
      <View testID={testID} accessibilityLabel={source.uri} onTouchEnd={() => onError({ error: 'missing' })} />,
    { prefetch: jest.fn(() => Promise.resolve(true)), clearMemoryCache: jest.fn(() => Promise.resolve(true)) });
  return { Image };
});

const SIZED = 'https://images.example.com/products/abc-r.webp';
const OLD = 'https://images.example.com/products/abc.webp';

describe('sizedImageUri', () => {
  it('picks the smallest copy that covers the view', () => {
    expect(sizedImageUri(SIZED, 48, 3)).toBe('https://images.example.com/products/abc-r.w160.webp');
    expect(sizedImageUri(SIZED, 134, 3)).toBe('https://images.example.com/products/abc-r.w400.webp');
    expect(sizedImageUri(SIZED, 360, 3)).toBe(SIZED);
  });

  it('keeps older single-size photos and unknown widths on the original', () => {
    expect(sizedImageUri(OLD, 48, 3)).toBe(OLD);
    expect(sizedImageUri(SIZED, undefined, 3)).toBe(SIZED);
    expect(sizedImageUri(undefined, 48, 3)).toBeUndefined();
  });
});

describe('AppImage sizes', () => {
  it('requests the copy for a sized view and falls back to the original when the copy is missing', async () => {
    await render(<AppImage testID="photo" source={{ uri: SIZED }} style={{ width: 40, height: 40 }} />);
    expect(screen.getByTestId('photo').props.accessibilityLabel).toMatch(/-r\.w(160|400)\.webp$/);
    await fireEvent(screen.getByTestId('photo'), 'touchEnd');
    expect(screen.getByTestId('photo').props.accessibilityLabel).toBe(SIZED);
  });

  it('leaves older photos untouched', async () => {
    await render(<AppImage testID="photo" source={{ uri: OLD }} style={{ width: 40, height: 40 }} />);
    expect(screen.getByTestId('photo').props.accessibilityLabel).toBe(OLD);
  });
});

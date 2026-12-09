import { render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { AppImage } from '../src/components/AppImage';

jest.mock('expo-image', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return { Image: Object.assign((props: unknown) => React.createElement(View, props), {
    clearMemoryCache: jest.fn(() => Promise.resolve(true)),
  }) };
});
jest.mock('nativewind', () => ({ cssInterop: jest.fn() }));

const originalOS = Platform.OS;
afterEach(() => { Platform.OS = originalOS; });

it('decodes iOS product cards independently of smaller images of the same URL', async () => {
  Platform.OS = 'ios';
  const uri = 'https://images.gloceries.com/product.webp';
  const view = await render(<>
    <AppImage testID="thumb" source={{ uri }} style={{ width: 32, height: 36 }} />
    <AppImage testID="card" source={{ uri }} style={{ width: 120, height: 135 }} />
  </>);
  for (const id of ['thumb', 'card']) {
    const image = view.getByTestId(id);
    expect(image.props.cachePolicy).toBe('disk');
    expect(image.props.enforceEarlyResizing).toBe(true);
    expect(image.props.source).toEqual({ uri }); // Same encoded file as the preloader.
  }
});

it('retains Android memory caching and native view-sized decoding', async () => {
  Platform.OS = 'android';
  const view = await render(<AppImage testID="photo" source={{ uri: 'https://images.gloceries.com/a.webp' }} />);
  expect(view.getByTestId('photo').props).toMatchObject({ cachePolicy: 'memory-disk', enforceEarlyResizing: true });
});

it('preserves explicit cache policy, priority and gallery transition choices', async () => {
  Platform.OS = 'ios';
  const view = await render(<AppImage testID="photo" source={{ uri: 'https://images.gloceries.com/a.webp' }} cachePolicy="none" priority="high" transition={0} />);
  expect(view.getByTestId('photo').props).toMatchObject({ cachePolicy: 'none', priority: 'high', transition: 0 });
});

it('does not change the default cache for images that disable early resizing', async () => {
  Platform.OS = 'ios';
  const view = await render(<AppImage testID="photo" source={{ uri: 'https://images.gloceries.com/a.webp' }} enforceEarlyResizing={false} />);
  expect(view.getByTestId('photo').props.cachePolicy).toBe('memory-disk');
});

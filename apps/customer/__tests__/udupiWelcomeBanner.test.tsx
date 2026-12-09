import { fireEvent, render } from '@testing-library/react-native';
import { UdupiWelcomeBanner, UDUPI_WELCOME_IMAGE } from '../src/screens/home/regional/components/UdupiWelcomeBanner';

jest.mock('../src/components/AppImage', () => ({ AppImage: (props: object) => {
  const { View } = jest.requireActual('react-native');
  return <View {...props} testID="udupi-header-artwork" />;
} }));

it('keeps the default artwork when no custom header has been published', async () => {
  const view = await render(<UdupiWelcomeBanner />);
  expect(view.getByTestId('udupi-header-artwork').props.source).toEqual({ uri: UDUPI_WELCOME_IMAGE });
});

it('shows a published replacement and restores the default after clearing it', async () => {
  const uri = 'https://images.gloceries.com/banners/new-udupi.webp';
  const view = await render(<UdupiWelcomeBanner imageUrl={uri} />);
  expect(view.getByTestId('udupi-header-artwork').props.source).toEqual({ uri });
  expect(view.getByTestId('udupi-header-artwork').props.priority).toBe('high');
  await view.rerender(<UdupiWelcomeBanner imageUrl="" />);
  expect(view.getByTestId('udupi-header-artwork').props.source).toEqual({ uri: UDUPI_WELCOME_IMAGE });
});

it('recovers from a failed upload when a different image is published', async () => {
  const uri = 'https://images.gloceries.com/banners/replacement.webp';
  const view = await render(<UdupiWelcomeBanner imageUrl="https://images.gloceries.com/banners/missing.webp" />);
  await fireEvent(view.getByTestId('udupi-header-artwork'), 'error');
  expect(view.getByTestId('udupi-header-artwork').props.source).not.toHaveProperty('uri');
  await view.rerender(<UdupiWelcomeBanner imageUrl={uri} />);
  expect(view.getByTestId('udupi-header-artwork').props.source).toEqual({ uri });
  expect(view.getByTestId('udupi-welcome-banner')).toBeTruthy();
});

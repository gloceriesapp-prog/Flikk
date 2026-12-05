import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { FestivalTab } from '../src/screens/home/festival/FestivalTab';
import { FestivalBanner } from '../src/screens/home/festival/banner/FestivalBanner';

jest.mock('../src/components/AppImage', () => ({ AppImage: jest.requireActual('react-native').Image }));
jest.mock('../src/screens/home/festival/greeting/FestivalGreetingPanel', () => ({ FestivalGreetingPanel: () => null }));
jest.mock('../src/screens/home/content/ManagedHomeTab', () => ({ useManagedHomeSectionItems: () => [] }));
jest.mock('../src/screens/home/hometab/HomeTabTileGrid', () => ({ HomeTabTileGrid: () => null }));
jest.mock('../src/api/appConfig', () => ({ useCopy: () => '', useCopyImage: () => '' }));

it('uses full width and configured background, then matches uploaded image proportions', async () => {
  const view = await render(<FestivalBanner uri="https://images.gloceries.com/welcome-a.webp" label="Christmas" backgroundColor="#76090F" />);
  const image = view.getByLabelText('Christmas welcome banner');
  expect(StyleSheet.flatten(view.getByTestId('festival-welcome-banner').props.style)).toMatchObject({ width: '100%', backgroundColor: '#76090F' });
  await fireEvent(image, 'load', { source: { width: 1600, height: 400 } });
  expect(StyleSheet.flatten(view.getByTestId('festival-welcome-banner').props.style).aspectRatio).toBe(4);
  await fireEvent(image, 'load', { source: { width: 0, height: 400 } });
  expect(StyleSheet.flatten(view.getByTestId('festival-welcome-banner').props.style).aspectRatio).toBe(4);
});
it('leaves no blank space when unset or broken and recovers when the artwork changes', async () => {
  const view = await render(<FestivalBanner uri={null} label="Christmas" backgroundColor="#76090F" />);
  expect(view.queryByTestId('festival-welcome-banner')).toBeNull();
  await view.rerender(<FestivalBanner uri="https://images.gloceries.com/broken.webp" label="Christmas" backgroundColor="#76090F" />);
  await fireEvent(view.getByLabelText('Christmas welcome banner'), 'error');
  expect(view.queryByTestId('festival-welcome-banner')).toBeNull();
  await fireEvent.press(view.getByLabelText('Retry Christmas welcome image'));
  expect(view.getByTestId('festival-welcome-banner')).toBeTruthy();
  await view.rerender(<FestivalBanner uri="https://images.gloceries.com/replacement.webp" label="Christmas" backgroundColor="#76090F" />);
  expect(view.getByTestId('festival-welcome-banner')).toBeTruthy();
});

it('keeps the saved welcome image visible when the legacy greeting panel is hidden', async () => {
  const view = await render(<FestivalTab tab={{ id: 'christmas', name: 'Christmas', tiles: [], banners: [], contentKey: 'festivals', festival: { enabled: true, title: 'Christmas', headerColor: '#76090F', backgroundColor: '#F3F8F2', headerImageUri: null, bannerImageUri: 'https://images.gloceries.com/saved.webp' } }} />);
  expect(view.getByLabelText('Christmas welcome banner').props.source).toEqual({ uri: 'https://images.gloceries.com/saved.webp' });
});

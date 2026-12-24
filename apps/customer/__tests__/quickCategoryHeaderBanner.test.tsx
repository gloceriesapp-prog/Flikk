import { act, fireEvent, render } from '@testing-library/react-native';
import { QuickCategoryHeaderBanner } from '../src/screens/home/quick-category-banner/QuickCategoryHeaderBanner';
import type { RemoteHomeTab } from '../src/screens/home/data/useHomeTabs';
jest.mock('../src/components/AppImage', () => ({ AppImage: (props: object) => {
  const View = jest.requireActual('react-native').View;
  return <View {...props} testID="banner-artwork" />;
} }));
const tab: RemoteHomeTab = { id: 'fresh', name: 'Fresh', contentKey: 'fresh', tiles: [], banners: [] };
it('shows temporary artwork without needing an uploaded banner', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={tab} />);
  expect(view.getByTestId('banner-artwork').props.source).toBeTruthy();
  expect(view.getByTestId('quick-category-header-banner').props.style.backgroundColor).toBe('#2E7D46');
  expect(view.getByTestId('banner-artwork').props.source.uri).toBeUndefined();
});
it('falls back on a failed upload and displays a newly published image immediately', async () => {
  const first = 'https://images.gloceries.com/old.webp';
  const next = 'https://images.gloceries.com/new.webp';
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: first }} />);
  expect(view.getByTestId('banner-artwork').props.source).toEqual({ uri: first });
  await fireEvent(view.getByTestId('banner-artwork'), 'error');
  expect(view.getByTestId('banner-artwork').props.source).not.toEqual({ uri: first });
  await view.rerender(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: next }} />);
  expect(view.getByTestId('banner-artwork').props.source).toEqual({ uri: next });
});

it('uses device width and the uploaded image proportions instead of a fixed crop', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: 'https://images.gloceries.com/landscape-size.webp' }} />);
  await fireEvent(view.getByTestId('banner-artwork'), 'load', { source: { width: 1600, height: 900 } });
  expect(view.getByTestId('quick-category-header-banner').props.style).toMatchObject({ width: '100%', aspectRatio: 1600 / 900, overflow: 'hidden' });
  expect(view.getByTestId('quick-category-header-banner').props.style.height).toBeUndefined();
  expect(view.getByTestId('banner-artwork').props.resizeMode).toBe('contain');
});
it('remeasures a new portrait image and ignores invalid dimensions or late events from the old image', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: 'https://images.gloceries.com/old-size.webp' }} />);
  const oldLoad = view.getByTestId('banner-artwork').props.onLoad;
  await fireEvent(view.getByTestId('banner-artwork'), 'load', { source: { width: 1200, height: 400 } });
  expect(view.getByTestId('quick-category-header-banner').props.style.aspectRatio).toBe(3);
  await view.rerender(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: 'https://images.gloceries.com/portrait-size.webp' }} />);
  await fireEvent(view.getByTestId('banner-artwork'), 'load', { source: { width: 600, height: 1000 } });
  expect(view.getByTestId('quick-category-header-banner').props.style.aspectRatio).toBe(0.6);
  await act(() => oldLoad({ source: { width: 2000, height: 200 } }));
  expect(view.getByTestId('quick-category-header-banner').props.style.aspectRatio).toBe(0.6);
  await fireEvent(view.getByTestId('banner-artwork'), 'load', { source: { width: 0, height: 0 } });
  expect(view.getByTestId('quick-category-header-banner').props.style.aspectRatio).toBe(0.6);
});

it('places the red pixel edge below the Meat artwork only', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, name: 'Meat & Seafood', contentKey: 'meat' }} />);
  expect(view.getByTestId('meat-header-edge')).toBeTruthy();
  expect(view.getByTestId('quick-category-header-banner').props.style.marginBottom).toBe(0);
  await view.rerender(<QuickCategoryHeaderBanner tab={tab} />);
  expect(view.queryByTestId('meat-header-edge')).toBeNull();
});

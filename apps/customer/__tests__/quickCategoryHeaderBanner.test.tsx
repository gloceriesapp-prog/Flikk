import { fireEvent, render } from '@testing-library/react-native';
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

it('keeps one banner shape whatever size is uploaded, full width and filled', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, headerImageUrl: 'https://images.gloceries.com/any-size.webp' }} />);
  const style = () => view.getByTestId('quick-category-header-banner').props.style;
  expect(style()).toMatchObject({ width: '100%', aspectRatio: 1080 / 384, overflow: 'hidden' });
  expect(style().height).toBeUndefined();
  expect(view.getByTestId('banner-artwork').props.resizeMode).toBe('cover');
  await view.rerender(<QuickCategoryHeaderBanner tab={tab} />);
  expect(style().aspectRatio).toBe(1080 / 384);
});

it('places the red pixel edge below the Meat artwork only', async () => {
  const view = await render(<QuickCategoryHeaderBanner tab={{ ...tab, name: 'Meat & Seafood', contentKey: 'meat' }} />);
  expect(view.getByTestId('meat-header-edge')).toBeTruthy();
  expect(view.getByTestId('quick-category-header-banner').props.style.marginBottom).toBe(0);
  await view.rerender(<QuickCategoryHeaderBanner tab={tab} />);
  expect(view.queryByTestId('meat-header-edge')).toBeNull();
});

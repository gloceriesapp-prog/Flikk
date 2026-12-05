import { fireEvent, render } from '@testing-library/react-native';
import { ShoppingBasket01Icon } from '@hugeicons/core-free-icons';
import { QuickTabIcon } from '../src/screens/home/quick-tab-icons/QuickTabIcon';
import { quickTabIconUri, quickTabWidth, quickTabScrollOffset } from '../src/screens/home/quick-tab-icons/policy';
jest.mock('../src/components/AppImage', () => ({
  AppImage: (props: object) => {
    const View = jest.requireActual('react-native').View;
    return <View {...props} testID="tab-artwork" />;
  },
}));
jest.mock('../src/components/AppIcon', () => ({
  AppIcon: () => {
    const View = jest.requireActual('react-native').View;
    return <View testID="tab-vector" />;
  },
}));
it('rewrites enabled public raster URLs only; preserves signatures and existing transforms', () => {
  const uri = 'https://images.gloceries.com/icons/fresh%20(1).png';
  expect(quickTabIconUri(uri)).toBe(uri);
  expect(quickTabIconUri(uri, true)).toBe(
    'https://images.gloceries.com/cdn-cgi/image/width=132,height=132,fit=contain,quality=80,format=webp/icons/fresh%20(1).png',
  );
  for (const original of [
    'https://images.gloceries.com/icons/fresh.png?token=private',
    'https://images.gloceries.com/icons/fresh.svg',
    'https://images.gloceries.com/cdn-cgi/image/width=132/icons/fresh.png',
    'https://other.example/fresh.png',
    'file:///fresh.png',
    'not a URL',
  ])
    expect(quickTabIconUri(original, true)).toBe(original);
});
it('caches artwork and recovers from failed uploads when Admin changes the URL', async () => {
  const view = await render(
    <QuickTabIcon uri="https://images.gloceries.com/icons/fresh.png" icon={ShoppingBasket01Icon} />,
  );
  expect(view.getByTestId('tab-artwork').props).toEqual(
    expect.objectContaining({
      cachePolicy: 'memory-disk',
      transition: 0,
      resizeMode: 'contain',
      contentPosition: 'bottom center',
      style: { width: 44, height: 44 },
    }),
  );
  await fireEvent(view.getByTestId('tab-artwork'), 'error', { error: '404' });
  expect(view.queryByTestId('tab-artwork')).toBeNull();
  expect(view.getByTestId('tab-vector')).toBeTruthy();
  await view.rerender(
    <QuickTabIcon
      uri="https://images.gloceries.com/icons/new-fresh.webp"
      icon={ShoppingBasket01Icon}
    />,
  );
  expect(view.getByTestId('tab-artwork').props.source.uri).toContain('new-fresh.webp');
});

it.each([360, 430])('clamps half-slot end scrolling on a %s dp screen without blank trailing space', width => {
  const slot = quickTabWidth(width, 7)!;
  expect(slot * 5.5).toBeCloseTo(width);
  expect(quickTabScrollOffset(1e6, width, 7)).toBeCloseTo(7 * slot - width);
  expect(quickTabScrollOffset(-100, width, 7)).toBe(0);
  expect(quickTabScrollOffset(slot * 1.2, width, 7)).toBeCloseTo(slot);
  expect(quickTabWidth(width, 4)).toBe(width / 4);
  expect(quickTabScrollOffset(100, width, 4)).toBe(0);
});

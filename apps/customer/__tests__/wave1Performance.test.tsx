import { useContext } from 'react';
import { Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { useSharedValue } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { NotchedProductGallery } from '../src/screens/home/products/image-area/NotchedProductGallery';
import { ProductTitleLayout, ProductTitleLayoutContext, TITLE_PROBE_LIMIT } from '../src/screens/home/products/ProductTitleLayout';
import { BottomNavBarItem } from '../src/components/BottomNavBar/BottomNavBarItem';
import { tapHaptic, selectionHaptic } from '../src/utils/haptics';
import type { Product } from '../src/screens/home/products/types';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: Object.assign(() => <View testID="mock-expo-image" />, { prefetch: jest.fn(), clearMemoryCache: jest.fn() }) };
});
jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'light' },
  impactAsync: jest.fn(() => Promise.reject(new Error('unsupported'))),
  selectionAsync: jest.fn(() => Promise.reject(new Error('unsupported'))),
}));
jest.mock('../src/features/language/content/ContentText', () => ({
  useContentText: (_entity: string, _id: string, _field: string, source: string) => source,
}));
jest.mock('../src/features/language/store', () => ({
  useLocale: () => 'en',
  useLanguageStore: (select: (state: { locale: string; uiRevision: number }) => unknown) => select({ locale: 'en', uiRevision: 0 }),
}));
jest.mock('../src/components/AppIcon', () => {
  const { View } = jest.requireActual('react-native');
  return { AppIcon: ({ color }: { color: string }) => <View testID="custom-app-icon" accessibilityLabel={color} /> };
});

function SinglePhoto() {
  const buttonWidth = useSharedValue(34);
  return <NotchedProductGallery images={['https://img.test/only.webp']} width={120} height={140} diameter={34} buttonWidth={buttonWidth} notched={false} />;
}

it('uses the plain View fast-path for single-photo non-notched cards (no SVG)', async () => {
  const view = await render(<SinglePhoto />);
  expect(view.getByTestId('product-photo-pager')).toBeTruthy();
  expect(view.getByTestId('mock-expo-image')).toBeTruthy();
  expect(view.queryByTestId('product-photo-pan')).toBeNull();
  const tree = JSON.stringify(view.toJSON());
  expect(tree).not.toContain('RNSVGSvgView');
  expect(tree).not.toContain('ForeignObject');
});

it('skips hidden title probes on large grids and reserves 2 lines', async () => {
  const largeList = Array.from({ length: TITLE_PROBE_LIMIT + 5 }, (_, idx) => ({ id: `p-${idx}`, name: `Item ${idx}` })) as Product[];
  function Reader() {
    const layout = useContext(ProductTitleLayoutContext)!;
    return <Text testID="lines">{layout.lines}</Text>;
  }
  const view = await render(<ProductTitleLayout products={largeList} cardWidth={120}><Reader /></ProductTitleLayout>);
  expect(view.getByTestId('lines').props.children).toBe(2);
  expect(view.queryByTestId('product-title-probe-p-0', { includeHiddenElements: true })).toBeNull();
});

it('renders backend-supplied tab.icon for vertical bottom-nav tabs', async () => {
  const view = await render(
    <BottomNavBarItem tab={{ id: 'schedule', label: 'Schedule', icon: [] }} isActive={false} onPress={jest.fn()} />,
  );
  expect(view.getByTestId('custom-app-icon')).toBeTruthy();
});

it('never throws when haptics are unavailable', () => {
  expect(() => tapHaptic()).not.toThrow();
  expect(() => selectionHaptic()).not.toThrow();
  expect(Haptics.impactAsync).toHaveBeenCalledWith('light');
  expect(Haptics.selectionAsync).toHaveBeenCalled();
});

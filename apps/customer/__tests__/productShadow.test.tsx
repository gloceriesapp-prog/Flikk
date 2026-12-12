import { render, renderHook, screen } from '@testing-library/react-native';
import { ProductImage, ProductShadowSwitchSync, useProductShadowSwitch, useShowProductShadow } from '../src/components/ProductImage';
import { productShadowEllipse, showProductShadow } from '../src/theme/productShadow';

let mockShadows: boolean | undefined = true;
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ productShadows: mockShadows }) }));
jest.mock('expo-image', () => {
  const { useEffect } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  // Reports a 200x100 (wide) photo once it "loads", like expo-image's onLoad.
  function Image({ onLoad }: { onLoad?: (event: unknown) => void }) {
    useEffect(() => { onLoad?.({ cacheType: 'none', source: { width: 200, height: 100 } }); }, [onLoad]);
    return <View testID="photo" />;
  }
  return { Image: Object.assign(Image, { prefetch: jest.fn(), clearMemoryCache: jest.fn() }) };
});

const cutout = { imageHasAlpha: true, shadowEnabled: true };

describe('showProductShadow', () => {
  it('needs the master switch, a real cut-out and the product toggle', () => {
    expect(showProductShadow(true, cutout)).toBe(true);
    expect(showProductShadow(false, cutout)).toBe(false);
    expect(showProductShadow(true, { ...cutout, imageHasAlpha: false })).toBe(false);
    expect(showProductShadow(true, { ...cutout, shadowEnabled: false })).toBe(false);
  });

  it('treats anything missing (older API, older cache) as no shadow', () => {
    expect(showProductShadow(undefined, cutout)).toBe(false);
    expect(showProductShadow(true, {})).toBe(false);
    expect(showProductShadow(true, { imageHasAlpha: true })).toBe(false);
    expect(showProductShadow(true, undefined)).toBe(false);
  });

  it('reads the master switch that app config syncs at the app root', async () => {
    mockShadows = true;
    await render(<ProductShadowSwitchSync />);
    expect((await renderHook(() => useShowProductShadow(cutout))).result.current).toBe(true);
    mockShadows = false;
    await render(<ProductShadowSwitchSync />);
    expect((await renderHook(() => useShowProductShadow(cutout))).result.current).toBe(false);
  });

  it('is off before app config has loaded', async () => {
    useProductShadowSwitch.setState({ enabled: false });
    expect((await renderHook(() => useShowProductShadow(cutout))).result.current).toBe(false);
  });
});

describe('ProductImage', () => {
  it('draws the shadow behind the photo, once the photo has loaded, only when asked', async () => {
    await render(<ProductImage showShadow width={100} height={130} source={{ uri: 'https://img.test/a.webp' }} />);
    expect(screen.getByTestId('product-shadow')).toBeTruthy();
    expect(screen.getByTestId('photo')).toBeTruthy();
  });

  it('draws only the photo without the flag', async () => {
    await render(<ProductImage showShadow={false} width={100} height={130} source={{ uri: 'https://img.test/a.webp' }} />);
    expect(screen.queryByTestId('product-shadow')).toBeNull();
  });

  it('centres the ellipse on the base line (90%) of the photo as fitted in its box', () => {
    // Square photo in a square box (detail screen): fills it.
    expect(productShadowEllipse(100, 100)).toEqual({ cx: 50, cy: 90, rx: 35, ry: 5.5 });
    // Square photo in the card tile (1:1.3): centred, 15 px down.
    expect(productShadowEllipse(100, 130)).toEqual({ cx: 50, cy: 105, rx: 35, ry: 5.5 });
    // Wide photo (2:1) in the tile: 100x50, centred 40 px down; base line at 40 + 45.
    expect(productShadowEllipse(100, 130, 2)).toEqual({ cx: 50, cy: 85, rx: 35, ry: 2.75 });
    // Tall photo (1:2) in a square box: 50x100, base line at 90.
    expect(productShadowEllipse(100, 100, 0.5)).toEqual({ cx: 50, cy: 90, rx: 17.5, ry: 5.5 });
  });
});

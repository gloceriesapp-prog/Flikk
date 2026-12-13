import { render, renderHook, screen } from '@testing-library/react-native';
import { ProductImage, ProductShadowSwitchSync, useProductShadowSwitch, useShowProductShadow } from '../src/components/ProductImage';
import { fittedImage, productShadowLayers, showProductShadow } from '../src/theme/productShadow';

let mockShadows: boolean | undefined = true;
jest.mock('../src/api/appConfig', () => ({ useAppConfig: () => ({ productShadows: mockShadows }) }));
jest.mock('expo-image', () => {
  const { useEffect } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  // Reports a 200x100 (wide) photo once it "loads", like expo-image's onLoad.
  function Image({ onLoad, tintColor, blurRadius }: { onLoad?: (event: unknown) => void; tintColor?: string; blurRadius?: number }) {
    useEffect(() => { onLoad?.({ cacheType: 'none', source: { width: 200, height: 100 } }); }, [onLoad]);
    return <View testID={tintColor ? `silhouette-${tintColor}-${blurRadius}` : 'photo'} />;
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
    expect(screen.getByTestId('product-shadow', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('photo')).toBeTruthy();
  });

  it('draws only the photo without the flag', async () => {
    await render(<ProductImage showShadow={false} width={100} height={130} source={{ uri: 'https://img.test/a.webp' }} />);
    expect(screen.queryByTestId('product-shadow', { includeHiddenElements: true })).toBeNull();
  });

  it('draws the shadow from the photo itself: two black, blurred silhouettes of the same image', async () => {
    await render(<ProductImage showShadow width={100} height={130} source={{ uri: 'https://img.test/a.webp' }} />);
    // Wide 2:1 photo fitted 100x50 -> blur 3% of 100 = 3; one blur for both layers (one decode).
    expect(screen.getAllByTestId('silhouette-#000-3', { includeHiddenElements: true })).toHaveLength(2);
  });

  it('fits the photo whole and centred in its box', () => {
    expect(fittedImage(100, 130)).toEqual({ left: 0, top: 15, width: 100, height: 100 });
    expect(fittedImage(100, 130, 2)).toEqual({ left: 0, top: 40, width: 100, height: 50 });
    expect(fittedImage(100, 100, 0.5)).toEqual({ left: 25, top: 0, width: 50, height: 100 });
  });

  it('offsets the silhouette down and right: a soft cast layer and a darker contact layer', () => {
    const { image, blurRadius, layers } = productShadowLayers(100, 130);
    expect(image).toEqual({ left: 0, top: 15, width: 100, height: 100 });
    expect(blurRadius).toBe(3);
    const [cast, contact] = layers;
    expect(cast).toEqual({ name: 'cast', opacity: 0.24, translateX: 2.5, translateY: 5 });
    expect(contact).toEqual({ name: 'contact', opacity: 0.28, translateX: 0.4, translateY: 1.2 });
    // Light from the upper left: both fall below and to the right.
    for (const layer of layers) { expect(layer.translateX).toBeGreaterThanOrEqual(0); expect(layer.translateY).toBeGreaterThan(0); }
    // The contact layer hugs the edge and is darker.
    expect(contact.translateY).toBeLessThan(cast.translateY);
    expect(contact.opacity).toBeGreaterThan(cast.opacity);
  });

  it('keeps the blur within what both platforms support', () => {
    expect(productShadowLayers(20, 20).blurRadius).toBe(2);
    expect(productShadowLayers(2000, 2000).blurRadius).toBe(25);
  });
});

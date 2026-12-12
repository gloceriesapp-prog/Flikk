import { memo, useEffect, useId } from 'react';
import { create } from 'zustand';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { AppImage } from './AppImage';
import { useAppConfig } from '../api/appConfig';
import { productShadow, productShadowEllipse, showProductShadow } from '../theme/productShadow';

type AppImageProps = React.ComponentProps<typeof AppImage>;

// The contact shadow alone, sized to its image box. Drawn behind the photo.
export const ProductShadow = memo(function ProductShadow({ width, height }: { width: number; height: number }) {
  const id = `product-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { cx, cy, rx, ry } = productShadowEllipse(width, height);
  return <Svg pointerEvents="none" testID="product-shadow" width={width} height={height} style={StyleSheet.absoluteFill} accessible={false}>
    <Defs>
      <RadialGradient id={id} cx="50%" cy="50%" rx="50%" ry="50%">
        <Stop offset="0" stopColor="#000" stopOpacity={productShadow.centerOpacity} />
        <Stop offset="1" stopColor="#000" stopOpacity={productShadow.edgeOpacity} />
      </RadialGradient>
    </Defs>
    <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={`url(#${id})`} />
  </Svg>;
});

// A product photo with the contact shadow behind it when showShadow is true.
// Same props, caching and recycling as AppImage; the box keeps the given size.
export const ProductImage = memo(function ProductImage({ showShadow, width, height, ...props }: AppImageProps & { showShadow: boolean; width: number; height: number }) {
  return <View style={{ width, height }}>
    {showShadow && <ProductShadow width={width} height={height} />}
    <AppImage {...props} style={[{ width, height }, props.style]} />
  </View>;
});

// The app-wide switch, read once from app config (GET /app-config, cached
// like the rest) by ProductShadowSwitchSync at the app root, so a long list of
// cards reads one boolean instead of each card subscribing to the query.
// Off until app config says otherwise.
export const useProductShadowSwitch = create<{ enabled: boolean }>(() => ({ enabled: false }));

// Development builds only: EXPO_PUBLIC_PRODUCT_SHADOWS_PREVIEW=true turns the
// switch on before the backend sends it. Release builds ignore it (__DEV__).
const DEV_PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_PRODUCT_SHADOWS_PREVIEW === 'true';

export function ProductShadowSwitchSync() {
  const enabled = useAppConfig().productShadows || DEV_PREVIEW;
  useEffect(() => { useProductShadowSwitch.setState({ enabled }); }, [enabled]);
  return null;
}

// The app-wide switch combined with the product's own flags.
export function useShowProductShadow(product: { imageHasAlpha?: boolean; shadowEnabled?: boolean } | undefined): boolean {
  return showProductShadow(useProductShadowSwitch(state => state.enabled), product);
}

import { memo, useEffect, useId, useState } from 'react';
import { create } from 'zustand';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { AppImage } from './AppImage';
import { useAppConfig } from '../api/appConfig';
import { productShadow, productShadowEllipse, showProductShadow } from '../theme/productShadow';

type AppImageProps = React.ComponentProps<typeof AppImage>;

// Photo width / height from expo-image's load event; undefined if unknown.
export function aspectOf(event: unknown): number | undefined {
  const source = (event as { source?: { width?: number; height?: number } } | undefined)?.source;
  return source?.width && source?.height ? source.width / source.height : undefined;
}

// The contact shadow alone, sized to its image box. Drawn behind the photo.
// aspect = the photo's width / height (cut-outs come in any shape); it
// follows the photo as fitted ('contain') in the box.
export const ProductShadow = memo(function ProductShadow({ width, height, aspect }: { width: number; height: number; aspect?: number }) {
  const id = `product-shadow-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const { cx, cy, rx, ry } = productShadowEllipse(width, height, aspect);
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
// The shadow assumes the photo is shown whole ('contain'), as product cut-outs are.
// Same props, caching and recycling as AppImage; the box keeps the given size.
export const ProductImage = memo(function ProductImage({ showShadow, width, height, onLoad, ...props }: AppImageProps & { showShadow: boolean; width: number; height: number }) {
  // The shadow waits for the photo's real shape, so it never sits at a guess.
  const [aspect, setAspect] = useState<number>();
  return <View style={{ width, height }}>
    {showShadow && aspect !== undefined && <ProductShadow width={width} height={height} aspect={aspect} />}
    <AppImage {...props} style={[{ width, height }, props.style]}
      onLoad={event => { setAspect(aspectOf(event) ?? 1); onLoad?.(event); }} />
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

import { memo, useEffect, useState } from 'react';
import { create } from 'zustand';
import { StyleSheet, View } from 'react-native';
import { AppImage } from './AppImage';
import { useAppConfig } from '../api/appConfig';
import { productShadowLayers, showProductShadow } from '../theme/productShadow';

type AppImageProps = React.ComponentProps<typeof AppImage>;

// Photo width / height from expo-image's load event; undefined if unknown.
export function aspectOf(event: unknown): number | undefined {
  const source = (event as { source?: { width?: number; height?: number } } | undefined)?.source;
  return source?.width && source?.height ? source.width / source.height : undefined;
}

// The shadow alone, sized to its image box, drawn behind the photo: the
// cut-out's own silhouette, black and blurred (theme/productShadow.ts). source is
// the same photo, so it comes from the image cache. aspect = the photo's
// width / height; it follows the photo as fitted ('contain') in the box.
export const ProductShadow = memo(function ProductShadow({ width, height, aspect, source }: { width: number; height: number; aspect?: number; source: AppImageProps['source'] }) {
  const { image, blurRadius, layers } = productShadowLayers(width, height, aspect);
  return <View pointerEvents="none" testID="product-shadow" style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
    {layers.map(layer => <AppImage key={layer.name} source={source} tintColor="#000" blurRadius={blurRadius} contentFit="fill" transition={0} accessible={false}
      style={{ position: 'absolute', left: image.left, top: image.top, width: image.width, height: image.height, opacity: layer.opacity,
        transform: [{ translateX: layer.translateX }, { translateY: layer.translateY }] }} />)}
  </View>;
});

// A product photo with the contact shadow behind it when showShadow is true.
// The shadow assumes the photo is shown whole ('contain'), as product cut-outs are.
// Same props, caching and recycling as AppImage; the box keeps the given size.
export const ProductImage = memo(function ProductImage({ showShadow, width, height, onLoad, ...props }: AppImageProps & { showShadow: boolean; width: number; height: number }) {
  // The shadow waits for the photo's real shape, so it never sits at a guess.
  const [aspect, setAspect] = useState<number>();
  return <View style={{ width, height }}>
    {showShadow && aspect !== undefined && <ProductShadow width={width} height={height} aspect={aspect} source={props.source} />}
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

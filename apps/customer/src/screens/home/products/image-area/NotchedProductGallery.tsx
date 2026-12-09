import { translateUI , useLanguageRender} from "../../../../features/language/translate";
/** @jsxImportSource react */
import { memo, useId, useMemo, useState } from 'react';
import { PanResponder, View } from 'react-native';
import Svg, { ClipPath, Defs, ForeignObject, G, Path } from 'react-native-svg';
import Animated, { useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useAdjacentImagePreload } from '../../../../components/media/useImageLookahead';
import { AppImage } from '../../../../components/AppImage';
import { PLACEHOLDER_IMAGE_URI } from '../../../../theme/placeholderImage';
import { cardDotWindow } from '../../../../components/ProductImageGallery';
import { notchedCardPath } from './notchedCardGeometry';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G<{ matrix?: number[] }>);

// Viewport priority changes must update only the tiny preloader and native
// images, not rebuild the entire SVG gallery on each viewability boundary.
function AdjacentPhotoWarmer({ photos, index }: { photos: readonly string[]; index: number }) {
  useAdjacentImagePreload(photos.slice(index + 1, index + 3));
  return null;
}

// White (#FFF) under this reads as about #F6F7F9, the box's light grey.
const PHOTO_TINT = 'rgba(30, 50, 90, 0.038)';

export const NotchedProductGallery = memo(function NotchedProductGallery({ images, width, height, diameter, buttonWidth, notched, resizeMode = 'cover', surfaceColor = '#F6F7F9', photoTint = PHOTO_TINT }: {
  images: readonly string[]; width: number; height: number; diameter: number; buttonWidth: SharedValue<number>; notched: boolean; resizeMode?: 'cover' | 'contain'; surfaceColor?: string; photoTint?: string;
}) {
  useLanguageRender();
  const baseId = `product-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(() => new Set());
  // A newly decoded native image invalidates the SVG's cached drawing.
  const id = `${baseId}-${loaded.size}`;
  const [index, setIndex] = useState(0);
  const [swiped, setSwiped] = useState(false);
  const offset = useSharedValue(0);
  const photos = images.length ? images : [PLACEHOLDER_IMAGE_URI];
  const pathProps = useAnimatedProps(() => ({ d: notchedCardPath(width, height, diameter, Math.max(0, buttonWidth.value - diameter), notched) }));
  const slideProps = useAnimatedProps(() => ({ matrix: [1, 0, 0, 1, offset.value, 0] }));
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => photos.length > 1 && Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.3,
    onPanResponderGrant: () => setSwiped(true),
    onPanResponderMove: (_, gesture) => { offset.set(Math.min(0, Math.max(-(photos.length - 1) * width, -index * width + gesture.dx))); },
    onPanResponderRelease: (_, gesture) => {
      const delta = Math.abs(gesture.dx) > width * 0.2 || Math.abs(gesture.vx) > 0.4 ? (gesture.dx < 0 ? 1 : -1) : 0;
      const next = Math.min(photos.length - 1, Math.max(0, index + delta));
      setIndex(next); offset.set(withTiming(-next * width, { duration: 180 }));
    },
    onPanResponderTerminate: () => { offset.set(withTiming(-index * width, { duration: 180 })); },
  }), [photos.length, index, width, offset]);
  return <View testID="product-photo-pager" style={{ width, height }} {...pan.panHandlers}>
    <AdjacentPhotoWarmer photos={photos} index={index} />
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} accessible={false}>
      <Defs><ClipPath id={id}><AnimatedPath animatedProps={pathProps} /></ClipPath></Defs>
      <G clipPath={`url(#${id})`}>
        <Path d={`M0 0H${width}V${height}H0Z`} fill={surfaceColor} />
        <AnimatedG animatedProps={slideProps}>
          {photos.map((uri, i) => i === 0 || swiped ? <ForeignObject key={`${i}:${uri}`} x={i * width} y={0} width={width} height={height}>
            <View style={{ width, height }}>
              {/* Photo fills the box edge to edge; a faint grey tint over it
                  turns a white photo background into the card's soft grey. */}
              <AppImage source={{ uri }} style={{ width, height }} resizeMode={resizeMode} transition={0} priority={i === index ? undefined : 'low'}
                onLoad={() => setLoaded(previous => previous.has(uri) ? previous : new Set([...previous, uri]))} />
              <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, backgroundColor: photoTint }} />
            </View>
          </ForeignObject> : null)}
        </AnimatedG>
      </G>
    </Svg>
    {photos.length > 1 && <View pointerEvents="none" accessibilityLabel={translateUI("ui.8474a54a4dfd1f3c", {value1: index + 1, value2: photos.length}, "Photo {value1} of {value2}")}
      style={{ position: 'absolute', left: 8, bottom: 8, flexDirection: 'row', gap: 2 }}>
      {cardDotWindow(photos.length, index).map(i => <View key={i} style={{ width: 6, height: 6, borderRadius: 3,
        borderWidth: 1, borderColor: '#738078', backgroundColor: i === index ? '#738078' : '#FFFFFF' }} />)}
    </View>}
  </View>;
});

import { translateUI, useLanguageRender } from "../features/language/translate";
// A product's photos: one photo renders as a plain image; two or more become
// a horizontal pager with dots (card: up to 3 round dots; hero: one per
// photo, the active one widens). Used by
// the product card and the detail sheet's hero, so both read the same list
// (Product.imageUrls, cover first — see api/products.ts).
//
// Taps fall through to the parent Pressable (the card opens its detail
// sheet); only a horizontal drag is taken by the pager.

import { memo, useState } from 'react';
import { View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
// Gesture-handler's ScrollView: on Android a plain nested horizontal scroller
// lost its swipe to the surrounding scroll view (detail sheet, product rows),
// so photos could not be slid; this one claims the horizontal drag. A paging
// ScrollView, not a FlatList: a FlatList inside the horizontal product rows is
// a nested VirtualizedList (React Native error, and list machinery per card).
// Only the first photo is mounted until the shopper starts a swipe.
import { ScrollView } from 'react-native-gesture-handler';
import { AppImage as Image } from './AppImage';
import { ProductShadow, aspectOf } from './ProductImage';
import { PLACEHOLDER_IMAGE_URI } from '../theme/placeholderImage';

interface Props {
  images: readonly string[];
  // 'card': up to 3 round dots bottom-left, clear of the card's ADD button.
  // 'hero': larger dots centered along the bottom.
  variant?: 'card' | 'hero';
  /** Contact shadow behind the cover photo (theme/productShadow.ts). */
  showShadow?: boolean;
}

const HERO_DOT = { size: 6, active: 16, gap: 4 } as const;
// Card: round dots, at most 3 shown; the window slides with the photo.
const CARD_DOTS_MAX = 3;
const CARD_DOT = 6;
// The card's frame is near-square, so 'cover' fills it cleanly. The hero is a
// wide, short strip: 'cover' blew packshots up and cropped them, so it shows
// the whole photo instead.
const FIT = { card: 'cover', hero: 'contain' } as const;
// Detail photos must not reuse an early-resized thumbnail from the memory
// cache. Decode the available source pixels for the hero; keep grid images
// small with AppImage’s platform-safe caching, and keep offscreen photos unmounted.
const IMAGE_POLICY = {
  card: { enforceEarlyResizing: true },
  hero: { enforceEarlyResizing: false, cachePolicy: 'disk' },
} as const;

function ProductImageGalleryImpl({ images, variant = 'card', showShadow = false }: Props) {
  useLanguageRender();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const [aspect, setAspect] = useState<number>();
  if (images.length <= 1) {
    return <View className="h-full w-full" onLayout={event => setBox({ width: Math.round(event.nativeEvent.layout.width), height: Math.round(event.nativeEvent.layout.height) })}>
      {showShadow && box.width > 0 && aspect !== undefined && <ProductShadow width={box.width} height={box.height} aspect={aspect} source={{ uri: images[0] || PLACEHOLDER_IMAGE_URI }} />}
      <Image source={{ uri: images[0] || PLACEHOLDER_IMAGE_URI }} className="h-full w-full" resizeMode={FIT[variant]} {...IMAGE_POLICY[variant]}
        onLoad={event => setAspect(aspectOf(event) ?? 1)} />
    </View>;
  }
  // Keyed by the list so a recycled list cell showing another product starts
  // again at its first photo instead of keeping the old scroll offset.
  return <Pager key={images.join('|')} images={images} variant={variant} showShadow={showShadow} />;
}

function Pager({ images, variant, showShadow }: Required<Props>) {
  useLanguageRender();
  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);
  const [coverAspect, setCoverAspect] = useState<number>();
  const [index, setIndex] = useState(0);
  const [swiped, setSwiped] = useState(false);

  const onLayout = (event: LayoutChangeEvent) => { setWidth(Math.round(event.nativeEvent.layout.width)); setHeight(Math.round(event.nativeEvent.layout.height)); };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setIndex(Math.min(images.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width))));
  };

  return (
    <View className="h-full w-full" onLayout={onLayout}>
      {width === 0 ? (
        <Image source={{ uri: images[0] }} className="h-full w-full" resizeMode={FIT[variant]} {...IMAGE_POLICY[variant]} />
      ) : (
        <ScrollView
          horizontal
          pagingEnabled
          nestedScrollEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setSwiped(true)}
          onMomentumScrollEnd={onScroll}
        >
          {images.map((uri, i) => (
            i === 0 || swiped
              ? <View key={`${i}:${uri}`} style={{ width, height: '100%' }}>
                {showShadow && i === 0 && height > 0 && coverAspect !== undefined && <ProductShadow width={width} height={height} aspect={coverAspect} source={{ uri }} />}
                <Image source={{ uri }} style={{ width, height: '100%' }} resizeMode={FIT[variant]} {...IMAGE_POLICY[variant]}
                  onLoad={i === 0 ? event => setCoverAspect(aspectOf(event) ?? 1) : undefined} />
              </View>
              : <View key={`${i}:${uri}`} style={{ width }} />
          ))}
        </ScrollView>
      )}

      <View
        pointerEvents="none"
        className={`absolute bottom-2 left-0 right-0 flex-row ${variant === 'card' ? 'justify-start pl-2' : 'justify-center'}`}
      >
        {variant === 'card' ? (
          <CardDots count={images.length} index={index} />
        ) : (
          <View
            accessibilityLabel={translateUI("ui.8474a54a4dfd1f3c", {value1: index + 1, value2: images.length}, "Photo {value1} of {value2}")}
            className="flex-row items-center rounded-full bg-white/80 px-1.5 py-1"
            style={{ gap: HERO_DOT.gap }}
          >
            {images.map((uri, i) => (
              <View
                key={`${i}:${uri}`}
                style={{
                  height: HERO_DOT.size,
                  width: i === index ? HERO_DOT.active : HERO_DOT.size,
                  borderRadius: HERO_DOT.size / 2,
                  backgroundColor: i === index ? '#155dfc' : 'rgba(16,28,16,0.25)',
                }}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

export function cardDotWindow(count: number, index: number): number[] {
  const shown = Math.min(count, CARD_DOTS_MAX);
  const start = Math.min(Math.max(0, index - 1), count - shown);
  return Array.from({ length: shown }, (_, i) => start + i);
}

function CardDots({ count, index }: { count: number; index: number }) {
  useLanguageRender();
  return (
    <View accessibilityLabel={translateUI("ui.8474a54a4dfd1f3c", {value1: index + 1, value2: count}, "Photo {value1} of {value2}")} className="flex-row items-center" style={{ gap: 2 }}>
      {cardDotWindow(count, index).map((i) => (
        <View
          key={i}
          style={{
            height: CARD_DOT,
            width: CARD_DOT,
            borderRadius: CARD_DOT / 2,
            borderWidth: 1,
            borderColor: 'rgba(16,28,16,0.35)',
            backgroundColor: i === index ? 'rgba(16,28,16,0.55)' : '#FFFFFF',
          }}
        />
      ))}
    </View>
  );
}

export const ProductImageGallery = memo(ProductImageGalleryImpl);

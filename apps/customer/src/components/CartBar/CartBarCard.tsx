import { actionColors } from '../../theme/tokens';
import { APP_FONT } from '../../theme/fonts';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../features/language/translate';
import { Pressable, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../AppImage';
import { PLACEHOLDER_IMAGE_URI } from '../../theme/placeholderImage';
import type { CartItem } from '../../store/useCartStore';
import { CART_BAR_HEIGHT, CART_PILL_HEIGHT } from './layout';

interface Props {
  width: number;
  quantity: number;
  /** Newest first; newest is drawn in front at the right of the image stack. */
  previewItems?: CartItem[];
  welcomeMessage?: string | null;
  onPress: () => void;
}

export function CartBarCard({ width, quantity, previewItems = [], welcomeMessage, onPress }: Props) {
  useLanguageRender();
  const preview = previewItems.slice(0, 3).reverse();
  return <View style={[styles.container, { width }]} pointerEvents="box-none">
    {welcomeMessage ? <View style={styles.offer}>
      <Text numberOfLines={1} style={styles.offerText}>{welcomeMessage}</Text>
    </View> : null}
    <View testID="floating-cart-pill" collapsable={false} style={styles.pill}>
      <LinearGradient pointerEvents="none" colors={['#FF1B50', '#EB003D']} style={styles.gradient} />
      <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.abf6792a6f13fff8', { value1: quantity, value2: quantity === 1 ? 'item' : 'items' }, 'View cart, {value1} {value2}')}
      onPress={onPress} style={styles.touch} android_ripple={{ color: 'rgba(255,255,255,0.14)', borderless: false }}>
      {preview.length ? <View style={styles.images} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {preview.map((item, index) => <View key={item.id} testID={`cart-preview-${item.id}`} style={[styles.avatar, { marginLeft: index ? -20 : 0, zIndex: index + 1 }]}>
          <AppImage source={{ uri: item.imageUrl || PLACEHOLDER_IMAGE_URI }} style={styles.image} resizeMode="contain" accessible={false} transition={0} />
        </View>)}
      </View> : null}
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.title}>{translateUI('cart.preview.title', undefined, 'View cart')}</Text>
        <Text numberOfLines={1} style={styles.count}>{translateUI(quantity === 1 ? 'cart.preview.item' : 'cart.preview.items', { value1: quantity }, quantity === 1 ? '{value1} Item' : '{value1} Items')}</Text>
      </View>
      </Pressable>
    </View>
  </View>;
}
const styles = StyleSheet.create({
  container: { maxWidth: '100%', height: CART_BAR_HEIGHT, alignItems: 'center', justifyContent: 'flex-end' },
  offer: { marginBottom: 6, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#FCEEF0' },
  offerText: { color: actionColors.fill, fontFamily: APP_FONT.semibold, fontSize: 12, lineHeight: 16 },
  // Clip on a native View with static styles so the rounded outline is kept
  // on Android too, independently of Pressable/NativeWind state handling.
  pill: { maxWidth: '100%', minHeight: CART_PILL_HEIGHT - 12, borderRadius: 999, overflow: 'hidden', backgroundColor: actionColors.fill },
  gradient: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 999 },
  touch: { paddingVertical: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingLeft: 6, paddingRight: 16, gap: 8 },
  images: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  avatar: { width: 48, height: 48, borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: actionColors.fill, backgroundColor: '#FFFFFF' },
  image: { width: '100%', height: '100%' },
  copy: { flexShrink: 1, minWidth: 0, paddingVertical: 2 },
  title: { fontFamily: APP_FONT.semibold, fontSize: 17, lineHeight: 21, color: '#FFFFFF' },
  count: { fontFamily: APP_FONT.medium, fontSize: 12.5, lineHeight: 16, color: '#FFFFFF' },
});

import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../../features/language/translate';
import { IconlyChevronLeft } from '../../../components/icons/IconlyChevronLeft';
import { IconlyHeart } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import type { CheckoutQuote } from '../../../api/checkout';
import { StoreClosedSign } from './StoreClosedSign';
import { SavingsStrip } from './SavingsStrip';
import { CART_COLORS } from '../cartStyles';

export interface CheckoutHeaderProps {
  hasItems: boolean;
  compact?: boolean;
  /** Shop or ordering closed for this cart: shows the hanging sign. */
  closed?: { reopensAt?: string };
  quote?: Pick<CheckoutQuote, 'bill'>;
  onBack: () => void;
  onWishlist: () => void;
}

// Plain title bar. The delivery time lives in the "Your order" card.
export function CheckoutHeader({ hasItems, closed, quote, onBack, onWishlist, compact = false }: CheckoutHeaderProps) {
  useLanguageRender();
  return <View testID="checkout-header" style={styles.root}>
    <View style={[styles.navigation, compact && styles.compactNavigation]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Go back')} onPress={onBack} hitSlop={6} style={styles.iconButton}>
        <IconlyChevronLeft size={22} color={CART_COLORS.title} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{translateCopy('Checkout')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Wishlist')} onPress={onWishlist} hitSlop={6} style={styles.iconButton}>
        <IconlyHeart size={22} color={CART_COLORS.title} />
      </Pressable>
    </View>
    {hasItems && !compact && <View style={styles.below}>
      {closed && <View style={styles.sign}><StoreClosedSign width={74} /></View>}
      <SavingsStrip bill={quote?.bill} />
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  root: { backgroundColor: CART_COLORS.card },
  navigation: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12, paddingVertical: 8 },
  compactNavigation: { borderBottomWidth: 1, borderBottomColor: CART_COLORS.line },
  iconButton: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: CART_COLORS.line, backgroundColor: CART_COLORS.card, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: APP_FONT.bold, fontSize: 17, lineHeight: 23, color: CART_COLORS.title },
  below: { backgroundColor: CART_COLORS.page },
  sign: { alignItems: 'center', backgroundColor: CART_COLORS.card },
});

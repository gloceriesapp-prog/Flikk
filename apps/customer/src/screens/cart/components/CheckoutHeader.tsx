import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { LinearGradient as NativeGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyChevronLeft } from '../../../components/icons/IconlyChevronLeft';
import { IconlyCalendar } from '../../../components/icons/IconlyCalendar';
import { IconlyHeart } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import type { CheckoutQuote } from '../../../api/checkout';
import type { DeliveryWindow } from '../../../utils/deliveryWindow';
import { originalBillTotal } from '../quote/billComparison';
import { CheckoutEtaBadge } from './CheckoutEtaBadge';
import { CheckoutSavingsPill } from './CheckoutSavingsPill';

const CURVE = 'M0 0H96C118 0 131 6 143 20L148 32Q154 40 164 40H236Q246 40 252 32L257 20C269 6 282 0 304 0H400';
export interface CheckoutHeaderProps {
  hasItems: boolean;
  compact?: boolean;
  window: Pick<DeliveryWindow, 'min' | 'max'>;
  statusLabel?: string;
  quote?: Pick<CheckoutQuote, 'bill'>;
  onBack: () => void;
  onWishlist: () => void;
}

export function CheckoutHeader({ hasItems, window, statusLabel, quote, onBack, onWishlist, compact = false }: CheckoutHeaderProps) {
  useLanguageRender();
  const timed = hasItems && !statusLabel && Number.isFinite(window.min) && Number.isFinite(window.max) && window.min > 0 && window.max >= window.min;
  const eta = window.min === window.max ? String(window.min) : `${window.min}–${window.max}`;
  const title = !hasItems ? translateCopy('Checkout') : statusLabel || (timed ? translateUI('cart.header.estimatedDelivery', {value1: eta}, 'Estimated delivery in {value1} minutes') : translateCopy('Delivery time will be confirmed'));
  const original = quote ? originalBillTotal(quote.bill) : undefined;
  const savings = original !== undefined && quote ? Math.round((original - quote.bill.total) * 100) / 100 : 0;
  return <View testID="checkout-header" style={[styles.root, compact && styles.compactRoot, !hasItems && { minHeight: 76 }]}>
    {hasItems && !compact && <View pointerEvents="none" style={styles.panel}><Svg accessible={false} width="100%" height="100%" viewBox="0 0 400 126" preserveAspectRatio="none">
      <Defs><LinearGradient id="checkout-savings-panel" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor="#F0F0F5" /><Stop offset="0.55" stopColor="#F0EFF6" /><Stop offset="1" stopColor="#EDEEF4" />
      </LinearGradient></Defs>
      <Path d={`${CURVE}V126H0Z`} fill="url(#checkout-savings-panel)" />
      <Path d={CURVE} fill="none" stroke="#83D5BA" strokeWidth={0.8} />
    </Svg></View>}
    <View style={[styles.navigation, compact && styles.compactNavigation]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Go back')} onPress={onBack} style={[styles.iconButton, compact && styles.compactIconButton]}>
        <IconlyChevronLeft size={25} color="#101A18" />
      </Pressable>
      <View accessible accessibilityRole="header" accessibilityLabel={compact ? `${translateCopy('Checkout')}. ${title}` : title} style={[styles.center, compact && styles.compactCenter]}>
        {compact ? <>
          <Text style={styles.compactTitle}>{translateCopy('Checkout')}</Text>
          <Text numberOfLines={2} style={styles.compactSubtitle}>{statusLabel || (timed
            ? translateUI('cart.header.compactDelivery', {value1: eta}, '{value1} minutes delivery') : title)}</Text>
        </> : timed ? <CheckoutEtaBadge window={window} /> : <View style={styles.status}>
          {hasItems && <IconlyCalendar size={26} color="#8E1B2E" />}
          <Text numberOfLines={3} style={styles.statusLabel}>{title}</Text>
        </View>}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Wishlist')} onPress={onWishlist} style={[styles.iconButton, compact && styles.compactIconButton]}>
        <IconlyHeart size={25} color="#101A18" />
      </Pressable>
    </View>
    {hasItems && <View style={[styles.savings, compact && styles.compactSavings]}>
      {compact && <NativeGradient pointerEvents="none" colors={['#EEFCF5', '#ECF5F6']} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill} />}
      <Text style={styles.savingsLabel}>{translateCopy(savings > 0 ? 'Your savings on this order!' : 'Review your order')}</Text>
      {savings > 0 && <CheckoutSavingsPill amount={savings} />}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  root: { minHeight: 192, backgroundColor: '#FFFFFF' },
  compactRoot: { minHeight: 112, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, overflow: 'hidden' },
  compactNavigation: { alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
  compactIconButton: { marginTop: 0 },
  compactCenter: { alignItems: 'flex-start', marginHorizontal: 10 },
  compactTitle: { fontFamily: APP_FONT.bold, fontSize: 19, lineHeight: 23, color: '#1B2026' },
  compactSubtitle: { marginTop: 2, fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 17, color: '#666A70' },
  compactSavings: { marginTop: 0, paddingTop: 12, paddingBottom: 12 },
  // Icons end at 61dp; keep a 13dp clear gap before the curved edge.
  panel: { position: 'absolute', top: 74, bottom: 0, left: 0, right: 0 },
  navigation: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 7, shadowColor: '#24352E', shadowOpacity: 0.09, shadowOffset: {width:0,height:2}, shadowRadius: 7, elevation: 2 },
  center: { flex: 1, alignItems: 'center', marginHorizontal: 10 },
  status: { minHeight: 76, justifyContent: 'center', alignItems: 'center', gap: 6 },
  statusLabel: { fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 20, color: '#25352E', textAlign: 'center' },
  savings: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 9, rowGap: 6, paddingHorizontal: 18, marginTop: 38, paddingBottom: 18 },
  savingsLabel: { flexShrink: 1, fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 21, color: '#00A77C', textAlign: 'center' },
});

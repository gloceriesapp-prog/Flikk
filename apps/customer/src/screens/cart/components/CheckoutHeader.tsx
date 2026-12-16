import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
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
import { StoreClosedSign } from './StoreClosedSign';
import { CheckoutSavingsPill } from './CheckoutSavingsPill';

// Traced from the reference: a smooth S-shaped shoulder into a short flat foot.
// 40 units deep in a 400-wide box, drawn CURVE_DEPTH dp deep on every phone.
const CURVE_DEPTH = 29;
const PAGE_GREY = '#F2F2F7';
const CURVE = 'M0 0H107C137 0 143 40 174 40H226C257 40 263 0 293 0H400';
export interface CheckoutHeaderProps {
  hasItems: boolean;
  compact?: boolean;
  window: Pick<DeliveryWindow, 'min' | 'max'>;
  statusLabel?: string;
  /** Shop or ordering closed for this cart: the hanging sign replaces the delivery clock. */
  closed?: { reopensAt?: string };
  quote?: Pick<CheckoutQuote, 'bill'>;
  onBack: () => void;
  onWishlist: () => void;
}

export function CheckoutHeader({ hasItems, window, statusLabel, closed, quote, onBack, onWishlist, compact = false }: CheckoutHeaderProps) {
  useLanguageRender();
  const timed = hasItems && !statusLabel && Number.isFinite(window.min) && Number.isFinite(window.max) && window.min > 0 && window.max >= window.min;
  const eta = window.min === window.max ? String(window.min) : `${window.min}–${window.max}`;
  const title = !hasItems ? translateCopy('Checkout') : statusLabel || (timed ? translateUI('cart.header.estimatedDelivery', {value1: eta}, 'Estimated delivery in {value1} minutes') : translateCopy('Delivery time will be confirmed'));
  const original = quote ? originalBillTotal(quote.bill) : undefined;
  const savings = original !== undefined && quote ? Math.round((original - quote.bill.total) * 100) / 100 : 0;
  return <View testID="checkout-header" style={[styles.root, compact && styles.compactRoot, !hasItems && { minHeight: 76 }]}>
    {hasItems && !compact && <View pointerEvents="none" style={styles.panel}>
      {/* Only the width stretches: the dip keeps its depth however tall the header grows. */}
      <Svg accessible={false} width="100%" height={CURVE_DEPTH + 2} viewBox="0 -1 400 42" preserveAspectRatio="none">
        <Path d={`${CURVE}V41H0Z`} fill={PAGE_GREY} />
      </Svg>
      {/* Same grey as the page behind the cart items (CartScreen bg-[#F2F2F7]), so the panel runs into it seamlessly. */}
      <View style={{ flex: 1, marginTop: -1, backgroundColor: PAGE_GREY }} />
      {/* Stroke stays above the overlapping fill so the flat foot never disappears. */}
      <Svg accessible={false} pointerEvents="none" width="100%" height={CURVE_DEPTH + 2} viewBox="0 -1 400 42" preserveAspectRatio="none" style={{position:'absolute',top:0,left:0}}>
        <Path d={CURVE} fill="none" stroke="#6FBA98" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </Svg>
    </View>}
    <View style={[styles.navigation, compact && styles.compactNavigation]}>
      <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Go back')} onPress={onBack} style={[styles.iconButton, compact && styles.compactIconButton]}>
        <IconlyChevronLeft size={25} color="#101A18" />
      </Pressable>
      <View accessible accessibilityRole="header" accessibilityLabel={compact ? `${translateCopy('Checkout')}. ${title}` : title} style={[styles.center, compact && styles.compactCenter]}>
        {compact ? <>
          <Text style={styles.compactTitle}>{translateCopy('Checkout')}</Text>
          <Text numberOfLines={2} style={styles.compactSubtitle}>{statusLabel || (timed
            ? translateUI('cart.header.compactDelivery', {value1: eta}, '{value1} minutes delivery') : title)}</Text>
        </> : closed && hasItems ? <StoreClosedSign width={74} /> : timed ? <CheckoutEtaBadge window={window} /> : <View style={styles.status}>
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
  root: { minHeight: 180, backgroundColor: '#FFFFFF' },
  compactRoot: { minHeight: 112, borderBottomLeftRadius: 20, borderBottomRightRadius: 20, overflow: 'hidden' },
  compactNavigation: { alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
  compactIconButton: { marginTop: 0 },
  compactCenter: { alignItems: 'flex-start', marginHorizontal: 10 },
  compactTitle: { fontFamily: APP_FONT.bold, fontSize: 19, lineHeight: 23, color: '#1B2026' },
  compactSubtitle: { marginTop: 2, fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 17, color: '#666A70' },
  compactSavings: { marginTop: 0, paddingTop: 12, paddingBottom: 12 },
  // The line meets the clock level with its MINUTES label (the reference).
  panel: { position: 'absolute', top: 70, bottom: 0, left: 0, right: 0 },
  navigation: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10 },
  iconButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 7, shadowColor: '#24352E', shadowOpacity: 0.09, shadowOffset: {width:0,height:2}, shadowRadius: 7, elevation: 2 },
  center: { flex: 1, alignItems: 'center', marginHorizontal: 10 },
  status: { minHeight: 76, justifyContent: 'center', alignItems: 'center', gap: 6 },
  statusLabel: { fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 20, color: '#25352E', textAlign: 'center' },
  savings: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 9, rowGap: 6, paddingHorizontal: 18, marginTop: 46, paddingBottom: 4 },
  savingsLabel: { flexShrink: 1, fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 21, color: '#00A77C', textAlign: 'center' },
});

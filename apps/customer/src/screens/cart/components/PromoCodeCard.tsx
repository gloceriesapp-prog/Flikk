import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyDiscountTag } from '../../../components/icons/IconlyDiscountTag';
import { useApplyCoupon } from '../../../features/coupons/useApplyCoupon';
import { useCartStore, type AppliedPromo } from '../../../store/useCartStore';
import { APP_FONT } from '../../../theme/fonts';
import { CART_COLORS, cartStyles } from '../cartStyles';

interface Props {
  appliedPromo: AppliedPromo | null;
  quotedDiscount?: number;
  // The welcome offer saves more, so this bill does not use the coupon.
  replacedByWelcome?: boolean;
  itemTotal: number;
  /** Set for guests: coupons need an account. */
  onSignIn?: () => void;
  onOpen: () => void;
}

export function PromoCodeCard({ appliedPromo, quotedDiscount, replacedByWelcome, itemTotal, onSignIn, onOpen }: Props) {
  useLanguageRender();
  const setAppliedPromo = useCartStore((state) => state.setAppliedPromo);
  const { code, busy, error, apply, changeCode } = useApplyCoupon();
  const disabled = !code.trim() || busy;
  const submit = () => {
    if (disabled) return;
    if (onSignIn) { onSignIn(); return; }
    void apply(itemTotal).then(applied => { if (applied) changeCode(''); });
  };
  return (
    <View style={styles.card}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>{translateCopy('Coupon code')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.2687ff7cb803a7b0', undefined, 'View all coupons and offers')} onPress={onOpen} hitSlop={8}>
          <Text style={cartStyles.link}>{translateCopy('View offers')}</Text>
        </Pressable>
      </View>
      {appliedPromo && <View style={styles.applied}>
        <View style={styles.appliedRow}>
          <IconlyDiscountTag size={20} color={CART_COLORS.action} />
          <Text style={styles.code}>{appliedPromo.code}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.32c8e071fb8e25b0', undefined, 'Remove promo code')} onPress={() => setAppliedPromo(null)} hitSlop={12}>
            <Text style={cartStyles.link}>{translateCopy('Remove')}</Text>
          </Pressable>
        </View>
        <Text style={[styles.saved, replacedByWelcome && styles.unused]}>
          {replacedByWelcome ? translateUI('welcomeOffer.cart.couponUnused', { code: appliedPromo.code }, '{code} not used on this order')
            : translateUI('cart.coupon.saved', { value1: (quotedDiscount ?? appliedPromo.discountAmount).toFixed(2) }, '₹{value1} saved')}
        </Text>
      </View>}
      <View style={styles.entry}>
        <TextInput accessibilityLabel={translateCopy('Coupon code')} placeholder={translateCopy('Enter Coupon Code')} placeholderTextColor={CART_COLORS.muted}
          value={code} onChangeText={changeCode} editable={!busy} autoCapitalize="characters" autoCorrect={false} maxLength={100}
          returnKeyType="done" onSubmitEditing={submit} style={styles.input} />
        <Pressable accessibilityRole="button" accessibilityLabel={translateCopy('Apply coupon')} accessibilityState={{ disabled, busy }}
          disabled={disabled} onPress={submit} style={styles.apply}>
          {busy ? <ActivityIndicator size="small" color={CART_COLORS.action} />
            : <Text style={[cartStyles.link, styles.applyText, disabled && styles.unused]}>{translateCopy('Apply')}</Text>}
        </Pressable>
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.error}>{translateCopy(error)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { ...cartStyles.card, gap: 14 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { flexShrink: 1, ...cartStyles.title },
  applied: { borderWidth: 1, borderColor: CART_COLORS.line, borderRadius: 12, padding: 12, gap: 8 },
  appliedRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { flex: 1, fontFamily: APP_FONT.semibold, fontSize: 15, color: CART_COLORS.title },
  saved: { fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 18, color: CART_COLORS.save },
  unused: { color: CART_COLORS.muted },
  entry: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: CART_COLORS.line, borderRadius: 12, paddingHorizontal: 16 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 10, fontFamily: APP_FONT.medium, fontSize: 15, color: CART_COLORS.title },
  apply: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
  applyText: { fontSize: 15 },
  error: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 18, color: '#B42318' },
});

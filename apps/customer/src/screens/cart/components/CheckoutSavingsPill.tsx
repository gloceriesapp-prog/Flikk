import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { RupeePrice } from '../../../components/RupeePrice';
import { translateUI } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';

/** A static SVG halo keeps the soft green bloom consistent on iOS and Android. */
export function CheckoutSavingsPill({ amount, compact = false }: { amount: number; compact?: boolean }) {
  return <View testID="checkout-savings" style={styles.root} accessible
    accessibilityLabel={translateUI('cart.header.savings', {value1: amount}, 'You save ₹{value1}')}>
    <View pointerEvents="none" style={styles.halo}>
      <Svg accessible={false} width="100%" height="100%" viewBox="0 0 160 90" preserveAspectRatio="none">
        <Defs><RadialGradient id="checkout-savings-glow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#4BA77D" stopOpacity={0.36} />
          <Stop offset="0.5" stopColor="#4BA77D" stopOpacity={0.2} />
          <Stop offset="1" stopColor="#4BA77D" stopOpacity={0} />
        </RadialGradient></Defs>
        <Rect width={160} height={90} fill="url(#checkout-savings-glow)" />
      </Svg>
    </View>
    <LinearGradient colors={compact ? ['#00B986', '#00845F'] : ['#55B184', '#337756']} start={{x:0,y:0}} end={{x:0,y:1}} style={styles.pill}>
      <RupeePrice amount={amount} size={18} color="#FFFFFF" style={{ fontFamily: APP_FONT.bold }} />
    </LinearGradient>
  </View>;
}
const styles = StyleSheet.create({
  root: { flexShrink: 0 },
  halo: { position: 'absolute', left: -28, right: -28, top: -21, bottom: -21 },
  pill: { minWidth: 86, minHeight: 28, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});

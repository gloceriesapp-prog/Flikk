import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { APP_FONT } from '../../../theme/fonts';

export function OfferZoneDivider({ label = 'Offer Zone' }: { label?: string }) {
  return (
    <LinearGradient
      colors={['#FFFFFF', '#F1FBF3', '#FFFFFF']}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.wrap}
    >
      <Text pointerEvents="none" accessible={false} style={[styles.pct, styles.left]}>%</Text>
      <View style={styles.center}>
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text pointerEvents="none" accessible={false} style={[styles.pct, styles.right]}>%</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 60,
    marginTop: 14,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  center: {
    paddingHorizontal: 16,
  },
  label: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: '#1E5B33',
  },
  pct: {
    position: 'absolute',
    fontFamily: APP_FONT.extrabold,
    fontSize: 58,
    color: 'rgba(30, 91, 51, 0.14)',
  },
  left: {
    left: -8,
    transform: [{ rotate: '-12deg' }],
  },
  right: {
    right: -8,
    transform: [{ rotate: '12deg' }],
  },
});

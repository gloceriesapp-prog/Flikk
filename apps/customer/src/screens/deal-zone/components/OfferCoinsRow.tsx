import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { DealZoneCoinConfig } from '../../../../../../packages/home-content/dealZone.js';
import { APP_FONT } from '../../../theme/fonts';

interface Props {
  coins: DealZoneCoinConfig[];
  onPressCoin: (coin: DealZoneCoinConfig) => void;
}

export function OfferCoinsRow({ coins, onPressCoin }: Props) {
  if (!coins.length) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={styles.row}
    >
      {coins.map((coin) => (
        <Pressable
          key={coin.id}
          testID={`deal-coin-${coin.id}`}
          accessibilityRole="button"
          accessibilityLabel={coin.label}
          onPress={() => onPressCoin(coin)}
          style={styles.item}
        >
          <View style={styles.outerCircle}>
            <View style={styles.innerCircle}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={styles.badge}>
                {coin.badgeText}
              </Text>
            </View>
          </View>
          <Text numberOfLines={1} style={styles.label}>{coin.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 14,
    backgroundColor: '#FFFFFF',
  },
  item: {
    width: 78,
    alignItems: 'center',
    gap: 6,
  },
  outerCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: '#1E5B33',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#0F4121',
  },
  innerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFD12E',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badge: {
    fontFamily: APP_FONT.extrabold,
    fontSize: 13.5,
    lineHeight: 16,
    color: '#1E5B33',
  },
  label: {
    fontFamily: APP_FONT.semibold,
    fontSize: 11.5,
    lineHeight: 14,
    color: '#1F2937',
    textAlign: 'center',
  },
});

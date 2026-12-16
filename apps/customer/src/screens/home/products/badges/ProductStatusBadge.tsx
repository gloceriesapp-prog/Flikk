import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { IconlyStar } from '../../../../components/icons/iconly';
import { APP_FONT } from '../../../../theme/fonts';
import { type ProductBadge, type ProductBadgeKind } from './productBadge';

const iconPaths: Record<Exclude<ProductBadgeKind, 'bestseller'>, string> = {
  fresh: 'M19 4C9 3 3 7 5 14c2 7 13 5 14-10ZM5 20 15 9m-6 6-1-5m4 2 5 1',
  chilled: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Zm3-6v9m-1 1h2M18 6h3m-3 4h2',
  frozen: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-1-4m10 14-1-4 4-1M4 14l4 1-1 4M17 5l-1 4 4 1',
};

function BadgeIcon({ kind }: { kind: ProductBadgeKind }) {
  if (kind === 'bestseller') return <IconlyStar size={12} color="#FFFFFF" />;
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path d={iconPaths[kind]} stroke="#FFFFFF" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

interface Props {
  badge: ProductBadge;
  cardWidth: number;
}

export function ProductStatusBadge({ badge, cardWidth }: Props) {
  const label = translateCopy(badge.label);
  return (
    <View testID="product-status-badge" pointerEvents="none" accessible accessibilityLabel={label}
      style={[styles.position, { maxWidth: Math.max(40, cardWidth - 12) }]}>
      <LinearGradient colors={badge.colors} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.pill}>
        <BadgeIcon kind={badge.kind} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.text}>{label}</Text>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', top: 8, right: 6 },
  pill: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 3, borderRadius: 11, paddingHorizontal: 6, paddingVertical: 3 },
  text: { flexShrink: 1, fontFamily: APP_FONT.semibold, fontSize: 10, lineHeight: 13, color: '#FFFFFF' },
});

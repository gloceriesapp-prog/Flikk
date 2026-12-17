import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { APP_FONT } from '../../../../theme/fonts';
import type { ProductBadge } from './productBadge';
import { tagStripStyle, type TagIcon } from './tagStripStyles';

const ICONS: Record<TagIcon, string> = {
  wave: 'M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2',
  leaf: 'M19 4C9 3 3 7 5 14c2 7 13 5 14-10ZM5 20 15 9',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0-5v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  wheat: 'M12 22V8m0 4c-2-1-3-3-3-5 2 0 3 2 3 5Zm0 0c2-1 3-3 3-5-2 0-3 2-3 5Zm0 5c-2-1-3-3-3-5 2 0 3 2 3 5Zm0 0c2-1 3-3 3-5-2 0-3 2-3 5ZM12 8c-1-1-1-3 0-5 1 2 1 4 0 5Z',
  thermo: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Zm3-6v9',
  snow: 'M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z',
};

// Foot-of-card strip for a product's catalogue tag (Fresh catch, Farm fresh,
// Today's fresh...): full card width, soft two-tone gradient, a small icon in
// the tag's ink, no arrow. Purely informative, never pressable.
export function ProductTagStrip({ badge }: { badge: ProductBadge }) {
  const style = tagStripStyle(badge);
  const label = translateCopy(style.text);
  return <View testID="product-tag-strip" pointerEvents="none" accessible accessibilityLabel={label} style={styles.wrap}>
    <LinearGradient colors={style.colors} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.strip}>
      <View style={[styles.iconChip, { backgroundColor: `${style.ink}1A` }]}>
        <Svg width={11} height={11} viewBox="0 0 24 24" fill="none" accessible={false}>
          <Path d={ICONS[style.icon]} stroke={style.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.text, { color: style.ink }]}>{label}</Text>
    </LinearGradient>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, alignSelf: 'stretch' },
  strip: { minHeight: 24, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 5, paddingLeft: 4, paddingRight: 8, paddingVertical: 3 },
  iconChip: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  text: { flexShrink: 1, fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 15 },
});

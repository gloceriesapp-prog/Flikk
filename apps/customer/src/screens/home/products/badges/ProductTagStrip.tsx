import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { APP_FONT } from '../../../../theme/fonts';
import type { ProductBadge } from './productBadge';
import { tagStripStyle } from './tagStripStyles';

// Foot-of-card strip for a product's catalogue tag (Fresh catch, Farm fresh,
// Today's fresh...): full card width, the tag colour fading left to right,
// text only, no arrow. Purely informative, never pressable.
export function ProductTagStrip({ badge }: { badge: ProductBadge }) {
  const style = tagStripStyle(badge);
  const label = translateCopy(style.text);
  return <View testID="product-tag-strip" pointerEvents="none" accessible accessibilityLabel={label} style={styles.wrap}>
    <LinearGradient colors={style.colors} locations={[0, 0.9]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={styles.strip}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={[styles.text, { color: style.ink }]}>{label}</Text>
    </LinearGradient>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, alignSelf: 'stretch' },
  strip: { minHeight: 24, borderRadius: 8, justifyContent: 'center', paddingHorizontal: 9, paddingVertical: 4 },
  text: { fontFamily: APP_FONT.bold, fontSize: 11.5, lineHeight: 15 },
});

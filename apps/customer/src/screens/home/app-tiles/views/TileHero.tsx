import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { translateCopy } from '../../../../features/language/translate';
import { APP_FONT } from '../../../../theme/fonts';

// Banner at the top of a tile view: the tile's colour fading down, a big
// title, a short line and an optional pill.
export function TileHero({ colors, title, subtitle, pill }: { colors: readonly [string, string]; title: string; subtitle: string; pill?: string }) {
  return <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
    {pill ? <View style={styles.pill}><Text style={styles.pillText}>{translateCopy(pill)}</Text></View> : null}
    <Text style={styles.title}>{translateCopy(title)}</Text>
    <Text style={styles.subtitle}>{translateCopy(subtitle)}</Text>
  </LinearGradient>;
}

const styles = StyleSheet.create({
  hero: { marginHorizontal: 16, marginTop: 16, borderRadius: 24, borderCurve: 'continuous', padding: 20, gap: 6 },
  pill: { alignSelf: 'flex-start', backgroundColor: '#FFE234', borderRadius: 999, borderWidth: 1.5, borderColor: '#1A1A1A', paddingHorizontal: 10, paddingVertical: 3, marginBottom: 4 },
  pillText: { fontFamily: APP_FONT.extrabold, fontSize: 11, letterSpacing: 0.4, color: '#1A1A1A' },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.5, color: '#FFFFFF' },
  subtitle: { fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 19, color: 'rgba(255,255,255,0.9)' },
});

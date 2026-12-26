import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ANDROID_SECTION_HEADING, ANDROID_SECTION_SUBHEADING } from '../../../theme/typography';
import { LinearGradient } from 'expo-linear-gradient';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { MANAGED_FONT } from '../../../theme/fonts';
import { BAND_THEMES, type BandTheme } from '../content/contracts';
import { BandHeadingContext } from '../components/SectionTitle';
import { ProductCardSurfaceContext } from '../products/ProductCardLayout';

const CUSTOM_BACKGROUND = '#FBE0C2';
const CUSTOM_TEXT = '#7A2E10';

// A Home product section drawn as a designed band: heading on the colour
// (preset theme, else the section's own colours), the section's products on a
// white panel so every card type stays readable.
export function HomeSectionBand({ theme, backgroundColor, textColor, title, subtitle, children }: {
  theme?: BandTheme | null; backgroundColor?: string | null; textColor?: string | null;
  title: string; subtitle: string | null; children: ReactNode;
}) {
  const palette = theme ? BAND_THEMES[theme] : undefined;
  const background = backgroundColor || CUSTOM_BACKGROUND;
  return <LinearGradient testID="home-section-band" colors={palette ? [palette.top, palette.bottom] : [background, background]} style={styles.band}>
    <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, ANDROID_SECTION_HEADING, { color: palette?.title ?? textColor ?? CUSTOM_TEXT }]}>{title}</Text>
    {subtitle ? <Text numberOfLines={2} style={[styles.subtitle, ANDROID_SECTION_SUBHEADING, { color: palette?.sub ?? textColor ?? CUSTOM_TEXT }]}>{subtitle}</Text> : null}
    <View style={styles.panel}>
      <BandHeadingContext.Provider value>
        <ProductCardSurfaceContext.Provider value="standard">{children}</ProductCardSurfaceContext.Provider>
      </BandHeadingContext.Provider>
    </View>
  </LinearGradient>;
}

const styles = StyleSheet.create({
  band: { marginVertical: 16, paddingTop: 22, paddingBottom: 14 },
  title: { fontFamily: MANAGED_FONT.extrabold, fontSize: 24, lineHeight: 28, paddingHorizontal: 16 },
  subtitle: { fontFamily: MANAGED_FONT.medium, fontSize: 13.5, lineHeight: 18, marginTop: 4, paddingHorizontal: 16 },
  panel: { marginTop: 16, marginHorizontal: 10, paddingTop: 14, borderRadius: 20, backgroundColor: '#FFFFFF', overflow: 'hidden' },
});

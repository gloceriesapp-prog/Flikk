import { memo, useId, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { MANAGED_FONT } from '../../../theme/fonts';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';
import { BAND_THEMES, type HomeContentSection, type BandTheme } from './contracts';

export const PremiumDesignedProductBand = memo(function PremiumDesignedProductBand({ section, productCount, onSeeAll, children }: {
  section: HomeContentSection & { bandTheme: BandTheme }; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const palette = BAND_THEMES[section.bandTheme];
  const { width } = useWindowDimensions();
  const { settings } = useSectionHeading();
  const [failed, setFailed] = useState<string>();
  const [height, setHeight] = useState(420);
  const pattern = `band-dots-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const hasArt = Boolean(section.imageUrl && failed !== section.imageUrl);
  // With a photo the header is a tall hero the cards overlap; without one it
  // stays a compact title strip.
  const bannerHeight = hasArt ? Math.max(190, width / 2.1) : Math.max(118, width / (section.imageAspectRatio || (390 / 118)));
  return <LinearGradient testID="premium-designed-band" colors={[palette.top, palette.top, palette.bottom]}
    locations={[0, Math.min(0.95, 96 / height), 1]} style={styles.band}
    onLayout={event => { const next = event.nativeEvent.layout.height; if (next > 0) setHeight(previous => Math.abs(previous - next) > 1 ? next : previous); }}>
    <View style={{ height: bannerHeight }}>
      <Svg pointerEvents="none" accessible={false} width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs><Pattern id={pattern} width={14} height={14} patternUnits="userSpaceOnUse"><Circle cx={2} cy={2} r={1} fill="#FFFFFF" opacity={0.07} /></Pattern></Defs>
        <Rect width="100%" height="100%" fill={`url(#${pattern})`} />
      </Svg>
      {hasArt ? <>
        <AppImage testID="premium-band-artwork" source={{ uri: section.imageUrl }} resizeMode="cover" contentPosition="right center"
          style={StyleSheet.absoluteFill} accessible={false} onError={() => setFailed(section.imageUrl)} />
        {/* Keep the heading readable over any photo, then melt into the cards. */}
        <LinearGradient pointerEvents="none" start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} locations={[0, 0.45, 0.75]}
          colors={[palette.top, `${palette.top}CC`, `${palette.top}00`]} style={StyleSheet.absoluteFill} />
        <LinearGradient pointerEvents="none" locations={[0.55, 1]} colors={[`${palette.top}00`, palette.top]} style={StyleSheet.absoluteFill} />
      </> : null}
      <View style={styles.heading}>
        <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: palette.title }]}>{settings?.title || section.title}</Text>
        {section.subtitle ? <Text numberOfLines={2} style={[styles.subtitle, { color: palette.sub }]}>{settings?.subtitle || section.subtitle}</Text> : null}
      </View>
    </View>
    <View style={{ marginTop: hasArt ? -56 : -10 }}>{children}</View>
    {onSeeAll ? <Pressable accessibilityRole="button" accessibilityLabel={`View all ${productCount ?? ''} ${section.title}`} onPress={onSeeAll}
      style={[styles.action, { backgroundColor: palette.accent }]}>
      <Text style={styles.actionText}>View all {productCount}</Text><IconlyChevronRight size={18} color="#101C10" />
    </Pressable> : null}
  </LinearGradient>;
});
const styles = StyleSheet.create({
  band: { width: '100%', paddingBottom: 16, marginVertical: 16 },
  heading: { position: 'absolute', left: 16, top: 22, width: '56%' },
  title: { fontFamily: MANAGED_FONT.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  subtitle: { fontFamily: MANAGED_FONT.medium, fontSize: 15, lineHeight: 20, marginTop: 6 },
  action: { marginHorizontal: 16, marginTop: 12, minHeight: 44, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10 },
  actionText: { fontFamily: MANAGED_FONT.bold, fontSize: 14, color: '#101C10' },
});

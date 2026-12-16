import { memo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../components/AppImage';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { MANAGED_FONT } from '../../../theme/fonts';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';
import { BAND_THEMES, type HomeContentSection, type BandTheme } from './contracts';

// Band "View All": a full-width pill, white unless admin picked a colour;
// the label flips to white on a dark fill so it always reads.
export function viewAllColors(fill?: string) {
  const bg = fill && /^#[0-9a-f]{6}$/i.test(fill) ? fill : '#FFFFFF';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(bg.slice(i, i + 2), 16));
  return { bg, fg: 0.299 * r! + 0.587 * g! + 0.114 * b! > 150 ? '#1E2026' : '#FFFFFF' };
}

export const PremiumDesignedProductBand = memo(function PremiumDesignedProductBand({ section, productCount, onSeeAll, children }: {
  section: HomeContentSection & { bandTheme: BandTheme }; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const palette = BAND_THEMES[section.bandTheme];
  const viewAll = viewAllColors(section.viewAllColor);
  const { width } = useWindowDimensions();
  const { settings } = useSectionHeading();
  const [failed, setFailed] = useState<string>();
  const [height, setHeight] = useState(420);
  const hasArt = Boolean(section.imageUrl && failed !== section.imageUrl);
  // Artwork belongs to the clipped header. Product cards begin below it,
  // with their own spacing instead of overlapping the image.
  const bannerHeight = hasArt ? Math.max(132, Math.min(140, width / 3)) : Math.max(118, width / (section.imageAspectRatio || (390 / 118)));
  return <LinearGradient testID="premium-designed-band" colors={[palette.top, palette.top, palette.bottom]}
    locations={[0, Math.min(0.95, 96 / height), 1]} style={styles.band}
    onLayout={event => { const next = event.nativeEvent.layout.height; if (next > 0) setHeight(previous => Math.abs(previous - next) > 1 ? next : previous); }}>
    <View testID="premium-band-header" style={{ height: bannerHeight, overflow: 'hidden' }}>
      {hasArt ? <>
        <AppImage testID="premium-band-artwork" source={{ uri: section.imageUrl }} resizeMode="cover" contentPosition="right center"
          style={StyleSheet.absoluteFill} accessible={false} onError={() => setFailed(section.imageUrl)} />
        {/* Keep the heading readable inside the header image area. */}
        <LinearGradient pointerEvents="none" start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} locations={[0, 0.45, 0.75]}
          colors={[palette.top, `${palette.top}CC`, `${palette.top}00`]} style={StyleSheet.absoluteFill} />
      </> : null}
      <View style={styles.heading}>
        <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: palette.title }]}>{settings?.title || section.title}</Text>
        {section.subtitle ? <Text numberOfLines={2} style={[styles.subtitle, { color: palette.sub }]}>{settings?.subtitle || section.subtitle}</Text> : null}
      </View>
    </View>
    <View testID="premium-band-content" style={{ paddingTop: 12 }}>{children}</View>
    {onSeeAll ? <Pressable accessibilityRole="button" accessibilityLabel={`View all ${productCount ?? ''} ${section.title}`} onPress={onSeeAll}
      style={[styles.action, { backgroundColor: viewAll.bg }]}>
      <Text style={[styles.actionText, { color: viewAll.fg }]}>View All</Text><IconlyChevronRight size={18} color={viewAll.fg} />
    </Pressable> : null}
  </LinearGradient>;
});
const styles = StyleSheet.create({
  band: { width: '100%', paddingBottom: 16, marginVertical: 16 },
  heading: { position: 'absolute', left: 16, top: 22, width: '56%' },
  title: { fontFamily: MANAGED_FONT.extrabold, fontSize: 26, lineHeight: 30, letterSpacing: -0.4 },
  subtitle: { fontFamily: MANAGED_FONT.medium, fontSize: 15, lineHeight: 20, marginTop: 6 },
  action: { marginHorizontal: 16, marginTop: 16, minHeight: 48, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10 },
  actionText: { fontFamily: MANAGED_FONT.semibold, fontSize: 15 },
});

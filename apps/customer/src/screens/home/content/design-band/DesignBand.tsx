import { memo, type ReactNode } from 'react';
import { ANDROID_SECTION_HEADING, ANDROID_SECTION_SUBHEADING } from '../../../../theme/typography';
import { Pressable, StyleSheet, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppImage } from '../../../../components/AppImage';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { IconlyChevronRight } from '../../../../components/icons/iconly';
import { MANAGED_FONT } from '../../../../theme/fonts';
import { useSectionHeading } from '../../section-heading/SectionHeadingScope';
import type { HomeContentSection } from '../contracts';
import { BAND_LAYOUT, bandHeaderHeight, viewAllColors, type BandPalette } from './bandStyle';
import { BandDeliveryLine } from './BandDeliveryLine';

export interface BandArtwork { source: ImageSourcePropType | { uri: string }; fill: 'cover' | 'contain'; onError?: () => void }

// The one designed-band layout (see bandStyle.ts).
export const DesignBand = memo(function DesignBand({ section, palette, artwork, productCount, onSeeAll, children }: {
  section: HomeContentSection; palette: BandPalette; artwork?: BandArtwork; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const { settings } = useSectionHeading();
  const viewAll = viewAllColors(section.viewAllColor);
  const title = settings?.title || section.title;
  const subtitle = settings?.subtitle || section.subtitle;
  return <View testID="designed-band" style={[styles.band, { backgroundColor: palette.background }]}>
    {/* Keep heading text in flow so wrapped titles/delivery lines grow the header. */}
    <View testID="band-header" style={[styles.header, artwork ? { minHeight: bandHeaderHeight(width) } : styles.headerTextOnly]}>
      {artwork ? <>
        <AppImage testID="band-header-artwork" source={artwork.source} contentFit={artwork.fill} contentPosition="right center"
          style={artwork.fill === 'cover' ? StyleSheet.absoluteFill : styles.containArt} accessible={false} onError={artwork.onError} />
        {/* A photo fades into the band colour behind the text. */}
        {artwork.fill === 'cover' && <LinearGradient pointerEvents="none" start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} locations={[0, 0.42, 0.7]}
          colors={[palette.background, `${palette.background}CC`, `${palette.background}00`]} style={StyleSheet.absoluteFill} />}
      </> : null}
      <View testID="band-heading" style={[styles.heading, artwork ? styles.headingOverArt : null]}>
        <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, ANDROID_SECTION_HEADING, { color: palette.title }]}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} style={[styles.subtitle, ANDROID_SECTION_SUBHEADING, { color: palette.sub }]}>{subtitle}</Text> : null}
        <BandDeliveryLine color={palette.title} />
      </View>
    </View>
    <View testID="band-content">{children}</View>
    {onSeeAll ? <Pressable accessibilityRole="button" accessibilityLabel={productCount ? `View all ${productCount} ${section.title}` : `View all ${section.title}`}
      onPress={onSeeAll} style={[styles.action, { backgroundColor: viewAll.bg }]}>
      <Text style={[styles.actionText, { color: viewAll.fg }]}>View All</Text><IconlyChevronRight size={18} color={viewAll.fg} />
    </Pressable> : null}
  </View>;
});

const styles = StyleSheet.create({
  band: { width: '100%', marginVertical: 8, paddingBottom: 18, overflow: 'hidden' },
  header: { overflow: 'hidden', marginBottom: 8 },
  headerTextOnly: { paddingTop: 20, paddingBottom: 6 },
  containArt: { position: 'absolute', right: 0, top: 8, bottom: 8, width: '46%' },
  heading: { paddingHorizontal: BAND_LAYOUT.inset },
  headingOverArt: { width: BAND_LAYOUT.textWidth, paddingTop: 22, paddingBottom: 12, paddingRight: 0 },
  title: { fontFamily: MANAGED_FONT.extrabold, fontSize: 24, lineHeight: 28, letterSpacing: -0.4 },
  subtitle: { fontFamily: MANAGED_FONT.medium, fontSize: 14, lineHeight: 18, marginTop: 4, opacity: 0.85 },
  action: { marginHorizontal: BAND_LAYOUT.inset, marginTop: 16, minHeight: 46, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10,
    shadowColor: '#000000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  actionText: { fontFamily: MANAGED_FONT.semibold, fontSize: 15 },
});

import { memo, useMemo, useState, type ReactNode } from 'react';
import { ANDROID_SECTION_HEADING, ANDROID_SECTION_SUBHEADING } from '../../../../theme/typography';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions, type ImageSourcePropType } from 'react-native';
import { BandRailContext, bandCardWidth, bandLeadWidth } from './bandRail';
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

// The designed-band layouts (see bandStyle.ts). A product row slides over the
// title and artwork; a grid sits under them.
export const DesignBand = memo(function DesignBand({ section, palette, artwork, productCount, onSeeAll, children }: {
  section: HomeContentSection; palette: BandPalette; artwork?: BandArtwork; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  if (section.layout !== 'grid' && productCount !== 0)
    return <SlidingBand section={section} palette={palette} artwork={artwork} productCount={productCount} onSeeAll={onSeeAll}>{children}</SlidingBand>;
  return <StackedBand section={section} palette={palette} artwork={artwork} productCount={productCount} onSeeAll={onSeeAll}>{children}</StackedBand>;
});

function SlidingBand({ section, palette, artwork, productCount, onSeeAll, children }: {
  section: HomeContentSection; palette: BandPalette; artwork?: BandArtwork; productCount?: number; onSeeAll?: () => void; children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const { settings } = useSectionHeading();
  const title = settings?.title || section.title;
  const subtitle = settings?.subtitle || section.subtitle;
  const lead = bandLeadWidth(width);
  const cardWidth = bandCardWidth(width);
  const [scrollX] = useState(() => new Animated.Value(0));
  // The All tab takes over once the cards have covered the intro.
  const [covered, setCovered] = useState(false);
  const rail = useMemo(() => ({
    lead, cardWidth,
    onScroll: Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
      useNativeDriver: true,
      listener: event => setCovered((event as { nativeEvent: { contentOffset: { x: number } } }).nativeEvent.contentOffset.x >= lead * 0.8), // listener is typed as unknown
    }),
  }), [lead, cardWidth, scrollX]);
  const fade = scrollX.interpolate({ inputRange: [0, lead * 0.6], outputRange: [1, 0], extrapolate: 'clamp' });
  return <View testID="designed-band" style={[styles.panel, { backgroundColor: palette.background }]}>
    <Animated.View testID="band-header" pointerEvents="none" style={[styles.intro, { width: lead, opacity: fade }]}>
      <View testID="band-heading" style={styles.introHeading}>
        <Text accessibilityRole="header" numberOfLines={3} maxFontSizeMultiplier={1.2} style={[styles.introTitle, { color: palette.title }]}>{title}</Text>
        {subtitle ? <Text numberOfLines={2} maxFontSizeMultiplier={1.2} style={[styles.introSubtitle, { color: palette.sub }]}>{subtitle}</Text> : null}
        <BandDeliveryLine color={palette.title} compact />
      </View>
      {artwork ? <View style={styles.introArt}>
        <AppImage testID="band-header-artwork" source={artwork.source} contentFit={artwork.fill} contentPosition="right center"
          style={StyleSheet.absoluteFill} accessible={false} onError={artwork.onError} />
        {artwork.fill === 'cover' && <LinearGradient pointerEvents="none" locations={[0, 0.35]}
          colors={[palette.background, `${palette.background}00`]} style={StyleSheet.absoluteFill} />}
      </View> : null}
    </Animated.View>
    <BandRailContext.Provider value={rail}><View testID="band-content">{children}</View></BandRailContext.Provider>
    {onSeeAll ? <View pointerEvents={covered ? 'auto' : 'none'} style={[styles.tab, { opacity: covered ? 1 : 0, backgroundColor: palette.background }]}>
      <Pressable testID="band-all-tab" accessibilityRole="button" accessibilityLabel={productCount ? `View all ${productCount} ${section.title}` : `View all ${section.title}`}
        onPress={onSeeAll} style={styles.tabPress} hitSlop={8}>
        <Text maxFontSizeMultiplier={1.2} style={[styles.tabText, { color: palette.title }]}>All</Text>
        <View style={[styles.tabDot, { backgroundColor: palette.title }]}><IconlyChevronRight size={14} color={palette.background} /></View>
      </Pressable>
    </View> : null}
  </View>;
}

function StackedBand({ section, palette, artwork, productCount, onSeeAll, children }: {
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
}

const styles = StyleSheet.create({
  panel: { width: '100%', marginVertical: 8, paddingVertical: 16, borderRadius: 22, borderCurve: 'continuous', overflow: 'hidden' },
  intro: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  introHeading: { paddingLeft: BAND_LAYOUT.inset, paddingRight: 8, paddingTop: 18 },
  introTitle: { fontFamily: MANAGED_FONT.extrabold, fontSize: 18, lineHeight: 21, letterSpacing: -0.3 },
  introSubtitle: { fontFamily: MANAGED_FONT.medium, fontSize: 12, lineHeight: 15, marginTop: 3, opacity: 0.85 },
  introArt: { flex: 1, maxHeight: 112, marginTop: 'auto', marginLeft: 18, marginRight: 18, marginBottom: 14 },
  tab: { position: 'absolute', left: 0, top: 16, borderTopRightRadius: 18, borderBottomRightRadius: 18,
    shadowColor: '#000000', shadowOpacity: 0.14, shadowRadius: 8, shadowOffset: { width: 2, height: 2 }, elevation: 4 },
  tabPress: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: BAND_LAYOUT.inset, paddingRight: 12 },
  tabText: { fontFamily: MANAGED_FONT.semibold, fontSize: 15 },
  tabDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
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

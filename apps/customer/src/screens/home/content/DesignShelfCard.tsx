import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy } from '../../../features/language/translate';
import { APP_FONT } from '../../../theme/fonts';
import { BAND_THEMES, type HomeContentSection } from './contracts';

// The "design card": a rounded tinted block holding one product shelf, with a
// large title and an "All" pill when there are more products than shown.
const DEFAULT = { background: '#FFE8D1', title: '#5A2A05' };

// Admin theme first, then the shelf's own colours. A white or empty background
// would hide the white product cards, so it takes the warm default.
export function designShelfColors(section: HomeContentSection) {
  if (section.bandTheme) return { background: BAND_THEMES[section.bandTheme].top, title: BAND_THEMES[section.bandTheme].title };
  const background = section.backgroundColor;
  if (!background || /^#f{3}(f{3})?$/i.test(background)) return DEFAULT;
  return { background, title: section.textColor || '#101C10' };
}

export function DesignShelfCard({ section, onSeeAll, children }: { section: HomeContentSection; onSeeAll?: () => void; children: ReactNode }) {
  const colors = designShelfColors(section);
  const hasHeader = Boolean(section.title || section.subtitle || onSeeAll);
  return (
    <View testID={`design-shelf-${section.id}`} style={[styles.card, { backgroundColor: colors.background }]}>
      {hasHeader ? <View style={styles.header}>
        <View style={styles.titles}>
          {section.title ? <Text accessibilityRole="header" numberOfLines={2} style={[styles.title, { color: colors.title }]}>{section.title}</Text> : null}
          {section.subtitle ? <Text numberOfLines={2} style={[styles.subtitle, { color: colors.title }]}>{section.subtitle}</Text> : null}
        </View>
        {onSeeAll ? <Pressable testID={`design-shelf-all-${section.id}`} accessibilityRole="button" accessibilityLabel={`${translateCopy('See all')} ${section.title}`} onPress={onSeeAll} hitSlop={8} style={styles.all}>
          <Text style={[styles.allText, { color: colors.title }]}>{translateCopy('All')} ›</Text>
        </Pressable> : null}
      </View> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginTop: 16, marginBottom: 4, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', paddingTop: 16, paddingBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, marginBottom: 14 },
  titles: { flex: 1 },
  title: { fontFamily: APP_FONT.extrabold, fontSize: 22, lineHeight: 26, letterSpacing: -0.4 },
  subtitle: { marginTop: 2, fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 17, opacity: 0.75 },
  all: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.45)' },
  allText: { fontFamily: APP_FONT.semibold, fontSize: 14, lineHeight: 18 },
});

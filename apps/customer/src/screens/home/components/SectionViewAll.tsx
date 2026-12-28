import { Pressable, StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateUI, useLanguageRender } from '../../../features/language/translate';
import { IconlyChevronRight } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';
import { useSectionHeading } from '../section-heading/SectionHeadingScope';

export function SectionViewAll({ onPress }: { onPress: () => void }) {
  useLanguageRender();
  const label = translateUI('home.section.viewAll', undefined, 'View All');
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={styles.button}>
    <View style={styles.row}>
      <Text numberOfLines={1} style={styles.label}>{label}</Text>
      <IconlyChevronRight size={18} color="#F91947" />
    </View>
  </Pressable>;
}

// Custom sweets headings share the same action ownership as SectionTitle.
export function SectionHeadingAction() {
  const { action } = useSectionHeading();
  return action ? <SectionViewAll onPress={action} /> : null;
}
const styles = StyleSheet.create({
  // 44dp to tap, but it takes only a title line of space.
  button: { minHeight: 44, marginBottom: -20, flexShrink: 0, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  label: { color: '#F91947', fontFamily: APP_FONT.semibold, fontSize: 16, lineHeight: 24, includeFontPadding: false },
});

import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../../../features/language/LocalizedText';
import { APP_FONT } from '../../../../theme/fonts';

/** Compact text header until the section's uploaded artwork is enabled. */
export function BentoSectionHeader({ title }: { title: string }) {
  return <View testID="bento-section-header" style={styles.root}>
    <View style={styles.accent} />
    <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>{title}</Text>
    <View style={styles.rule} />
  </View>;
}
const styles = StyleSheet.create({
  root: { minHeight: 44, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 9 },
  accent: { width: 3, height: 18, borderRadius: 2, backgroundColor: '#F81947' },
  title: { flexShrink: 1, fontFamily: APP_FONT.bold, fontSize: 18, lineHeight: 23, color: '#1B2026' },
  rule: { flex: 1, height: 1, marginLeft: 3, backgroundColor: '#ECEEF0' },
});

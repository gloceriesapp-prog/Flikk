import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { Pressable, StyleSheet, View } from 'react-native';
import { IconlyArrowLeft, IconlySearch } from '../../../components/icons/iconly';
import { APP_FONT } from '../../../theme/fonts';

interface Props { title: string; onBack: () => void; onSearch: () => void; eyebrow?: string }
export function CategoryDetailHeader({ title, onBack, onSearch, eyebrow = 'Category' }: Props) {
  useLanguageRender();
  return <View style={styles.header}>
    <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.6aadac2f2b7a6b8e', undefined, 'Go back')} onPress={onBack} hitSlop={4} style={styles.button}>
      <IconlyArrowLeft size={23} color="#12191C" />
    </Pressable>
    <View style={styles.heading}>
      <Text style={styles.eyebrow} numberOfLines={1}>{translateCopy(eyebrow)}</Text>
      <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>{title}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.c65cb6b210b9b6fc', undefined, 'Search products')} onPress={onSearch} hitSlop={4} style={styles.button}>
      <IconlySearch size={23} color="#12191C" />
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  header: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#FFFFFF' },
  button: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#F3F4F4', alignItems: 'center', justifyContent: 'center', marginVertical: 3 },
  heading: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { fontFamily: APP_FONT.medium, fontSize: 12, lineHeight: 16, color: '#8D9196' },
  title: { fontFamily: APP_FONT.bold, fontSize: 15, lineHeight: 20, color: '#191D23' },
});

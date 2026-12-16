import { LocalizedText as Text } from '../../../features/language/LocalizedText';
import { translateCopy, translateUI, useLanguageRender } from '../../../features/language/translate';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { APP_FONT } from '../../../theme/fonts';
import { actionColors } from '../../../theme/tokens';
import { activeFilterCount, SORT_OPTIONS, type FilterPanel, type ProductFilters } from './productFilters';

function ToolbarIcon({ sort, color }: { sort?: boolean; color: string }) {
  return <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" accessible={false}>
    {sort ? <Path d="M3 6h18M6 12h12m-8 6h4" stroke={color} strokeWidth={2.2} strokeLinecap="round" /> : <>
      <Path d="M3 5h18M3 12h18M3 19h18" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={8} cy={5} r={2.5} fill="#FFFFFF" stroke={color} strokeWidth={1.8} />
      <Circle cx={16} cy={12} r={2.5} fill="#FFFFFF" stroke={color} strokeWidth={1.8} />
      <Circle cx={9} cy={19} r={2.5} fill="#FFFFFF" stroke={color} strokeWidth={1.8} />
    </>}
  </Svg>;
}
export function CategoryFilterBar({ filters, onOpen }: { filters: ProductFilters; onOpen: (panel: FilterPanel) => void }) {
  useLanguageRender();
  const sorted = filters.sort !== 'recommended';
  const count = Math.max(0, activeFilterCount(filters) - Number(sorted));
  const sortLabel = sorted ? SORT_OPTIONS.find(option => option.value === filters.sort)?.shortLabel ?? 'Sort' : 'Sort';
  return <View testID="category-filter-bar" style={styles.bar}>
    <Pressable accessibilityRole="button" accessibilityLabel={translateUI('category.sortProducts', undefined, 'Sort products')} accessibilityState={{ selected: sorted }} onPress={() => onOpen('sort')} hitSlop={4} style={[styles.button, sorted && styles.active]}>
      <Text numberOfLines={1} style={[styles.label, sorted && styles.activeText]}>{translateCopy(sortLabel)}</Text>
      <ToolbarIcon sort color={sorted ? actionColors.fill : '#182027'} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={translateUI('ui.508fc35c9e26a9ca', { value1: count ? `, ${count} active` : '' }, 'Product filters{value1}')} onPress={() => onOpen('all')} hitSlop={4} style={[styles.button, count > 0 && styles.active]}>
      <Text numberOfLines={1} style={[styles.label, count > 0 && styles.activeText]}>{translateCopy('Filters')}</Text>
      <ToolbarIcon color={count ? actionColors.fill : '#182027'} />
      {count > 0 && <View style={styles.count}><Text style={styles.countText}>{count}</Text></View>}
    </Pressable>
  </View>;
}
const styles = StyleSheet.create({
  bar: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 9, backgroundColor: '#FFFFFF' },
  button: { minHeight: 36, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: '#DADDE1', backgroundColor: '#FFFFFF', shadowColor: '#27313A', shadowOpacity: 0.07, shadowRadius: 5, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  active: { borderColor: actionColors.fill },
  label: { flexShrink: 1, fontFamily: APP_FONT.semibold, fontSize: 13, lineHeight: 18, color: '#191F26' },
  activeText: { color: actionColors.fill },
  count: { minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: actionColors.fill },
  countText: { fontFamily: APP_FONT.bold, fontSize: 10, color: '#FFFFFF' },
});

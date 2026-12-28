import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../features/language/translate';
import type { Product } from '../../screens/home/products/types';
import { APP_FONT } from '../../theme/fonts';

/** Label column shaded, values on the right, as typed by admin. Usual names are translated. */
export function NutritionTable({ nutrition }: { nutrition: NonNullable<Product['nutrition']> }) {
  useLanguageRender();
  return (
    <View style={styles.box}>
      <Text accessibilityRole="header" style={styles.heading}>{translateCopy('Nutrition Info:')}</Text>
      <View style={styles.table}>
        <View style={styles.row}>
          <View style={[styles.labelCell, styles.headCell]} />
          <View style={[styles.valueCell, styles.headCell]}><Text style={styles.basis}>{translateCopy(nutrition.basis)}</Text></View>
        </View>
        {nutrition.rows.map((row, index) => {
          const last = index === nutrition.rows.length - 1;
          return (
            <View key={`${index}-${row.label}`} style={styles.row}>
              <View style={[styles.labelCell, !last && styles.labelLine]}><Text style={styles.cell}>{translateCopy(row.label)}</Text></View>
              <View style={[styles.valueCell, !last && styles.valueLine]}><Text style={[styles.cell, styles.value]}>{row.value}</Text></View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#F9F9FA', borderRadius: 16, paddingHorizontal: 4, paddingTop: 12, paddingBottom: 4, gap: 10 },
  heading: { paddingHorizontal: 1, fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 20, color: '#14171F' },
  table: { borderWidth: 1, borderColor: '#E3E3E7', borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  labelCell: { width: '43%', minHeight: 29, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 4, backgroundColor: '#F0F0F4' },
  valueCell: { flex: 1, minHeight: 29, justifyContent: 'center', alignItems: 'flex-end', paddingHorizontal: 11, paddingVertical: 4 },
  headCell: { minHeight: 37, justifyContent: 'flex-end', paddingBottom: 6 },
  labelLine: { borderBottomWidth: 1, borderBottomColor: '#DBDBE0' },
  valueLine: { borderBottomWidth: 1, borderBottomColor: '#E3E3E7' },
  basis: { fontFamily: APP_FONT.bold, fontSize: 13, lineHeight: 18, color: '#14171F', textAlign: 'right' },
  cell: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 18, color: '#62646B' },
  value: { textAlign: 'right' },
});

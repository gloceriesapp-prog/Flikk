import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../features/language/translate';
import type { Product } from '../../screens/home/products/types';
import { APP_FONT } from '../../theme/fonts';

type Nutrition = NonNullable<Product['nutrition']>;

/** A pack-table row's boxes: joined name and value, and gaps that close up. */
function tableCells(row: Nutrition['rows'][number], columns: number) {
  if (row.full) return [{ text: row.label, span: columns, bold: !!row.bold?.[0], side: '' }];
  const cells = Array.from({ length: columns }, (_, i) => (i === 0 ? row.label : i === 1 ? row.value : row.more?.[i - 2]) ?? '');
  const out: { text: string; span: number; bold: boolean; side: string }[] = [];
  cells.forEach((text, i) => {
    // Name and value share one box, value at its right ("Serving size   10 g").
    if (row.join && i === 1) { out[0]!.span += 1; out[0]!.side = text; return; }
    if (i > 0 && !text && cells.slice(i + 1).some(Boolean)) out[out.length - 1]!.span += 1;
    else out.push({ text, span: 1, bold: !!row.bold?.[i], side: '' });
  });
  return out;
}

// The name column is wider than the number columns, as on a pack.
const width = (first: boolean, span: number) => (first ? 2.5 + span - 1 : span);

/** Bordered grid laid out like the printed label. */
function PackTable({ nutrition }: { nutrition: Nutrition }) {
  const columns = nutrition.columns ?? 2;
  const gold = nutrition.tone !== 'white';
  const ink = gold ? styles.goldInk : styles.plainInk;
  const line = gold ? styles.goldLine : styles.plainLine;
  return (
    <View style={styles.pack}>
      <View style={[styles.grid, line, gold && styles.goldFill]}>
        {!!nutrition.basis && <View style={styles.gridRow}>
          <View style={[styles.gridCell, line, styles.gridFull]}><Text accessibilityRole="header" style={[styles.gridTitle, ink]}>{translateCopy(nutrition.basis)}</Text></View>
        </View>}
        {nutrition.rows.map((row, index) => (
          <View key={`${index}-${row.label}`} style={styles.gridRow} accessible>
            {tableCells(row, columns).map((cell, i) => (
              <View key={i} style={[styles.gridCell, line, !!cell.side && styles.joined, { flex: width(i === 0, cell.span) }]}>
                <Text style={[styles.gridText, ink, cell.bold && styles.gridBold, i > 0 && styles.gridCentre, !!cell.side && styles.joinedName]}>{i === 0 ? translateCopy(cell.text) : cell.text}</Text>
                {!!cell.side && <Text style={[styles.gridText, ink, cell.bold && styles.gridBold]}>{cell.side}</Text>}
              </View>
            ))}
          </View>
        ))}
      </View>
      {!!nutrition.note && <Text style={styles.note}>{nutrition.note}</Text>}
    </View>
  );
}

/** Label column shaded, values on the right, as typed by admin. Usual names are translated. */
export function NutritionTable({ nutrition }: { nutrition: Nutrition }) {
  useLanguageRender();
  if (nutrition.style === 'table') return <PackTable nutrition={nutrition} />;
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
              <View style={[styles.labelCell, !last && styles.labelLine]}><Text style={[styles.cell, row.bold?.[0] && styles.strong]}>{translateCopy(row.label)}</Text></View>
              <View style={[styles.valueCell, !last && styles.valueLine]}><Text style={[styles.cell, styles.value, row.bold?.[1] && styles.strong]}>{row.value}</Text></View>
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
  strong: { fontFamily: APP_FONT.bold, color: '#14171F' },
  pack: { gap: 6, paddingHorizontal: 4, paddingTop: 8, paddingBottom: 4 },
  grid: { borderTopWidth: 1.5, borderLeftWidth: 1.5, borderRightWidth: 0.5, borderBottomWidth: 0.5, backgroundColor: '#FFFFFF' },
  goldFill: { backgroundColor: '#EDC260' },
  goldLine: { borderColor: '#5A3A14' },
  plainLine: { borderColor: '#8A8C93' },
  goldInk: { color: '#33210A' },
  plainInk: { color: '#14171F' },
  gridRow: { flexDirection: 'row' },
  gridCell: { minWidth: 0, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRightWidth: 1, borderBottomWidth: 1 },
  joined: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  joinedName: { flexShrink: 1 },
  gridFull: { flex: 1 },
  gridTitle: { fontFamily: APP_FONT.bold, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  gridText: { fontFamily: APP_FONT.medium, fontSize: 14, lineHeight: 19 },
  gridBold: { fontFamily: APP_FONT.bold },
  gridCentre: { textAlign: 'center' },
  note: { fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 15, color: '#62646B' },
});

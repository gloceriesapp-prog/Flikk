import { StyleSheet, View } from 'react-native';
import { LocalizedText as Text } from '../../features/language/LocalizedText';
import { translateCopy, useLanguageRender } from '../../features/language/translate';
import type { Product } from '../../screens/home/products/types';
import { APP_FONT } from '../../theme/fonts';

type Nutrition = NonNullable<Product['nutrition']>;

const PACK_TITLE = 'Nutritional Information';

/**
 * The one layout every product's nutrition is drawn in: the printed pack label.
 * Adds the title and the "Amount per …" line when the saved data has none, and
 * leaves out an empty serving size line and empty columns. No numbers are added.
 */
export function packView(value: Nutrition): Nutrition {
  const filled = (row: Nutrition['rows'][number]) => [row.value, ...(row.more ?? [])].some((cell) => !!cell?.trim());
  const rows = value.rows.filter((row) => (row.label.trim() || filled(row)) && !(/^serving size/i.test(row.label) && !filled(row)));
  const per = /^per /i.test(value.basis) ? value.basis : '';
  if (per && !rows.some((row) => /^amount per/i.test(row.label))) {
    const first = rows.findIndex((row) => !row.full && !/^serving size/i.test(row.label));
    rows.splice(first < 0 ? rows.length : first, 0, { label: per.replace(/^per/i, 'Amount per'), value: '', bold: [true, true, true], join: true });
  }
  // A third column is shown only when some nutrient has something in it.
  const used = rows.filter((row) => !row.full && !/^amount per/i.test(row.label))
    .reduce((most, row) => Math.max(most, ...(row.more ?? []).map((cell, i) => (cell?.trim() ? i + 3 : 2))), 2);
  return { ...value, style: 'table', basis: !value.basis || per ? PACK_TITLE : value.basis, columns: Math.min(used, value.columns ?? 2), rows };
}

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
const width = (first: boolean, span: number) => (first ? 2 + span - 1 : span);

// The "Amount per …*" line is translated without its footnote mark.
const label = (text: string) => (text.endsWith('*') ? `${translateCopy(text.slice(0, -1))}*` : translateCopy(text));

/** The printed label's layout in the app's soft table style: shaded name column, rounded border. */
function PackTable({ nutrition }: { nutrition: Nutrition }) {
  const columns = nutrition.columns ?? 2;
  return (
    <View style={styles.box}>
      {!!nutrition.basis && <Text accessibilityRole="header" style={styles.heading}>{translateCopy(nutrition.basis)}</Text>}
      <View style={styles.table}>
        {nutrition.rows.map((row, index) => {
          const last = index === nutrition.rows.length - 1;
          const head = /^amount per/i.test(row.label);
          return (
            <View key={`${index}-${row.label}`} style={styles.row} accessible>
              {tableCells(row, columns).map((cell, i) => {
                const name = i === 0 && !row.full && !head;
                return (
                  <View key={i} style={[styles.cellBox, name && styles.nameCell, i > 0 && !name && styles.divided,
                    !last && (name ? styles.nameLine : styles.valueLine), !!cell.side && styles.joined, { flex: width(i === 0, cell.span) }]}>
                    <Text style={[styles.cell, i > 0 && styles.value, (cell.bold || head) && styles.strong, !!cell.side && styles.joinedName]}>{i === 0 ? label(cell.text) : cell.text}</Text>
                    {!!cell.side && <Text style={[styles.cell, cell.bold && styles.strong]}>{cell.side}</Text>}
                  </View>
                );
              })}
            </View>
          );
        })}
      </View>
      {!!nutrition.note && <Text style={styles.note}>{nutrition.note}</Text>}
    </View>
  );
}

/** Every product's nutrition, as typed by admin. Usual names are translated. */
export function NutritionTable({ nutrition }: { nutrition: Nutrition }) {
  useLanguageRender();
  return <PackTable nutrition={packView(nutrition)} />;
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#F9F9FA', borderRadius: 16, paddingHorizontal: 4, paddingTop: 12, paddingBottom: 4, gap: 10 },
  heading: { paddingHorizontal: 1, fontFamily: APP_FONT.semibold, fontSize: 15, lineHeight: 20, color: '#14171F' },
  table: { borderWidth: 1, borderColor: '#E3E3E7', borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row' },
  cellBox: { minWidth: 0, minHeight: 29, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 4 },
  nameCell: { backgroundColor: '#F0F0F4' },
  divided: { borderLeftWidth: 1, borderLeftColor: '#E3E3E7' },
  nameLine: { borderBottomWidth: 1, borderBottomColor: '#DBDBE0' },
  valueLine: { borderBottomWidth: 1, borderBottomColor: '#E3E3E7' },
  joined: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  joinedName: { flexShrink: 1 },
  cell: { fontFamily: APP_FONT.medium, fontSize: 13, lineHeight: 18, color: '#62646B' },
  value: { textAlign: 'right' },
  strong: { fontFamily: APP_FONT.bold, color: '#14171F' },
  note: { paddingHorizontal: 4, fontFamily: APP_FONT.medium, fontSize: 11, lineHeight: 15, color: '#62646B' },
});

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
const width = (first: boolean, span: number) => (first ? 2.5 + span - 1 : span);

// The "Amount per …*" line is translated without its footnote mark.
const label = (text: string) => (text.endsWith('*') ? `${translateCopy(text.slice(0, -1))}*` : translateCopy(text));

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
                <Text style={[styles.gridText, ink, cell.bold && styles.gridBold, i > 0 && styles.gridCentre, !!cell.side && styles.joinedName]}>{i === 0 ? label(cell.text) : cell.text}</Text>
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

/** Every product's nutrition, as typed by admin. Usual names are translated. */
export function NutritionTable({ nutrition }: { nutrition: Nutrition }) {
  useLanguageRender();
  return <PackTable nutrition={packView(nutrition)} />;
}

const styles = StyleSheet.create({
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

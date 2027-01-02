// Turns pasted text (a table from ChatGPT, Excel or a website, a `|` table, or
// plain "Protein 8 g" lines) into the product page's nutrition table. Only what
// was pasted is used: no number is added or recalculated. Whatever does not fit
// is listed in `skipped` so the person can fix it.
import { NUTRITION_LIMITS, type Nutrition, type NutritionRow } from './nutrition';

export interface PastedNutrition { nutrition: Nutrition | null; skipped: string[] }

const TITLE = 'Nutritional Information';
const AMOUNT = String.raw`(?:(?:<|>|~|≈|≤|≥)\s*)?\d[\d.,]*(?:\s*(?:kcal|kj|cal|mcg|µg|μg|mg|kg|g|ml|l|iu|%))?(?![a-z\d])`;
const PLAIN = new RegExp(String.raw`^(.*?[^\s:=\-–—])(?:\s*[:=–—]\s*|\s+-\s+|\s+)(${AMOUNT}(?:\s+${AMOUNT})*)$`, 'i');
const AMOUNTS = new RegExp(AMOUNT, 'gi');
// A line that explains the marks or the %RDA column, printed under the table.
const NOTE = /^(?:[*#†^]|note\b|%\s*rda\b)/i;
const NOTE_WORDS = /rda|daily|value|approx|based|diet|allowance|serv/i;

const isHeaderRow = (cells: string[]) =>
  /^(?:nutrients?|nutrition(?:al)?|amount|components?|typical|parameters?|particulars?)\b/i.test(cells[0] ?? '') ||
  cells.slice(1).some((cell) => /\bper\b|%\s*(?:rda|dv|daily)|^(?:value|amount)$/i.test(cell));

export function parseNutritionText(text: string): PastedNutrition {
  const lines = text.replace(/\r/g, '').split('\n').map((line) => line.trim()).filter(Boolean);
  const isTable = lines.some((line) => line.includes('\t') || /^\|.*\|/.test(line) || line.split('|').length > 2);
  const skipped: string[] = [];
  const rows: NutritionRow[] = [];
  const notes: string[] = [];
  let basis = '';
  let per = '';
  let hasHeader = false;

  const plain = (cell: string) => cell.replace(/\*\*|__|`/g, '').replace(/<br\s*\/?>/gi, ' ').trim();
  const push = (raw: string[], extra: Partial<NutritionRow> = {}) => {
    const cells = raw.slice(0, NUTRITION_LIMITS.columns);
    const [label = '', value = '', ...more] = cells.map(plain);
    const bold = cells.map((cell) => /^\*\*.+\*\*$|^__.+__$/.test(cell.trim()));
    const lost = raw.slice(NUTRITION_LIMITS.columns).map(plain).filter(Boolean);
    if (lost.length) skipped.push(`${label}: more than ${NUTRITION_LIMITS.columns} columns, left out ${lost.join(', ')}`);
    rows.push({ label, value, ...(more.length ? { more } : {}), ...(bold.some(Boolean) ? { bold } : {}), ...extra });
  };

  for (const line of lines) {
    if (/^(?:```|-{3,}$|={3,}$)/.test(line) || /^[|\s:+-]+$/.test(line)) continue;
    let cells: string[] | null = null;
    if (line.includes('\t')) cells = line.split('\t').map((cell) => cell.trim());
    else if (isTable && line.includes('|')) cells = line.replace(/^\||\|$/g, '').split('|').map((cell) => cell.trim());

    if (cells && cells.filter(Boolean).length > 1) {
      if (!rows.length && !hasHeader && isHeaderRow(cells)) {
        hasHeader = true;
        push(cells, { bold: cells.slice(0, NUTRITION_LIMITS.columns).map(() => true) });
      } else push(cells);
      continue;
    }

    const single = plain((cells ? cells.join(' ') : line).replace(/^(?:[-•▪]|\*(?=\s))\s*/, '').replace(/^#{1,6}\s+(?=.*nutri)/i, ''));
    if (!single) continue;
    if (/nutri(?:tion|tional)\b.*(?:information|info|facts|value)|^nutrition\b|^(?:amount |values? )?per \d/i.test(single) && !PLAIN.test(single.replace(/\bper\s+\d[\d.]*\s*(?:g|ml)\b/i, ''))) {
      per = /per\s+(?:serving|\d[\d.]*\s*(?:g|ml))/i.exec(single)?.[0] ?? per;
      const title = single.replace(/\(?\s*(?:amount\s+|values?\s+)?per\s+[^)]*\)?/i, '').replace(/[\s:–—-]+$/, '').trim();
      if (title) basis = title;
      continue;
    }
    if (NOTE.test(line) && (NOTE_WORDS.test(line) || !PLAIN.test(single))) { notes.push(line.replace(/^\*\*|\*\*$/g, '')); continue; }
    if (/servings? per/i.test(single)) { push([single], { full: true }); continue; }
    const match = PLAIN.exec(single);
    if (/^serving size/i.test(single)) {
      push(['Serving size', single.replace(/^serving size\s*[:=–—-]?\s*/i, '')], { join: true });
    } else if (match) {
      const [first = '', ...rest] = match[2]!.match(AMOUNTS) ?? [];
      const source = /^\s*(?:[-•▪]\s*)?\*\*/.test(line) ? `**${match[1]}**` : match[1]!;
      push([source, first, ...rest]);
    } else skipped.push(`Not understood: ${single}`);
  }

  if (!rows.some((row) => !row.full && (row.value || row.more?.some(Boolean)))) return { nutrition: null, skipped };

  if (per && !hasHeader) {
    const at = rows.findIndex((row) => !row.full && !/^serving size/i.test(row.label));
    rows.splice(at < 0 ? rows.length : at, 0, { label: per.replace(/^per/i, 'Amount per'), value: '', bold: [true, true, true], join: true });
  }
  if (rows.length > NUTRITION_LIMITS.rows) {
    skipped.push(...rows.splice(NUTRITION_LIMITS.rows).map((row) => `More than ${NUTRITION_LIMITS.rows} rows, left out ${row.label}`));
  }
  const columns = rows.reduce((most, row) => Math.max(most, row.full ? 2 : 2 + (row.more?.length ?? 0)), 2);
  const note = notes.join(' ');
  // Over-long text is kept, so it can be shortened in place; saving refuses it.
  for (const row of rows) {
    const long = row.full ? row.label.length > NUTRITION_LIMITS.line
      : row.label.length > NUTRITION_LIMITS.label || [row.value, ...(row.more ?? [])].some((cell) => cell.length > NUTRITION_LIMITS.value);
    if (long) skipped.push(`Too long, shorten before saving: ${row.label}`);
  }
  if (note.length > NUTRITION_LIMITS.note) skipped.push('The footnote is too long, shorten it before saving.');
  if (basis.length > NUTRITION_LIMITS.basis) { skipped.push(`Heading too long, not used: ${basis}`); basis = ''; }
  return { nutrition: { basis: basis || TITLE, rows, style: 'table', columns, ...(note ? { note } : {}) }, skipped };
}

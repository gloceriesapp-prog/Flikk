// CSV in and out for bulk upload. Pure, so it is tested on its own.

/** The file's text. Refuses anything but UTF-8, so Kannada is never garbled. */
export function decodeUtf8(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes); // also drops the BOM
  } catch {
    throw new Error('This file is not UTF-8. In Excel choose Save As › "CSV UTF-8"; in Google Sheets, Download › CSV.');
  }
}

/** RFC 4180 rows: quoted cells may hold commas, quotes ("") and new lines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.startsWith('﻿') ? text.slice(1) : text;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('The file has an unclosed quote. Save it as CSV again.');
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// A spreadsheet runs a cell that starts like a formula; a leading ' stops that.
const FORMULA = /^[=+\-@\t\r]/;
export const escapeCell = (value: string) => {
  const safe = FORMULA.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};
/** Undoes escapeCell, for a downloaded report that is uploaded again. */
export const unescapeCell = (value: string) => (value.startsWith("'") && FORMULA.test(value.slice(1)) ? value.slice(1) : value);

/** With a BOM, so Excel reads Kannada correctly. */
export const toCsv = (rows: string[][]) => `﻿${rows.map((row) => row.map(escapeCell).join(',')).join('\r\n')}\r\n`;

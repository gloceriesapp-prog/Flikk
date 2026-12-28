'use client';

import { tableCells, type Nutrition } from '@/lib/nutrition';

// What the customer app draws, so it can be checked against the pack before saving.
export function NutritionPreview({ value }: { value: Nutrition }) {
  const table = value.style === 'table';
  const columns = table ? value.columns ?? 2 : 2;
  const rows = value.rows.filter((row) => [row.label, row.value, ...(row.more ?? [])].some((cell) => cell?.trim()));
  return (
    <div className="mt-3 rounded-xl bg-bg p-3" aria-label="Preview">
      <p className="mb-2 text-xs font-medium text-muted">Preview in the app</p>
      <table className="w-full table-fixed border-collapse text-xs text-ink">
        <colgroup>{Array.from({ length: columns }, (_, i) => <col key={i} style={{ width: `${((i === 0 ? 2.2 : 1) / (2.2 + columns - 1)) * 100}%` }} />)}</colgroup>
        <tbody>
          <tr><th colSpan={columns} className="border border-border px-2 py-1 text-center font-bold">{table ? value.basis : `Nutrition Info: ${value.basis}`}</th></tr>
          {rows.map((row, index) => (
            <tr key={index}>
              {tableCells(table ? row : { ...row, full: false }, columns).map((cell, i) => (
                <td key={i} colSpan={cell.span}
                  className={`border border-border px-2 py-1 break-words ${cell.bold ? 'font-bold' : ''} ${i === 0 ? 'text-left' : 'text-center'}`}>{cell.text}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {table && value.note && <p className="mt-1 text-[11px] text-muted">{value.note}</p>}
    </div>
  );
}

'use client';

import { packView, tableCells, type Nutrition } from '../../lib/nutrition';

// What the customer app draws, so it can be checked against the pack before saving.
export function NutritionPreview({ value }: { value: Nutrition }) {
  const view = packView(value);
  const columns = view.columns ?? 2;
  return (
    <div className="mt-3 rounded-xl bg-bg p-3" aria-label="Preview">
      <p className="mb-2 text-xs font-medium text-muted">Preview in the app</p>
      <p className="mb-2 text-sm font-semibold text-ink">{view.basis}</p>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <table className="w-full table-fixed border-collapse text-xs text-muted">
          <colgroup>{Array.from({ length: columns }, (_, i) => <col key={i} style={{ width: `${((i === 0 ? 2 : 1) / (2 + columns - 1)) * 100}%` }} />)}</colgroup>
          <tbody>
            {view.rows.map((row, index) => {
              const head = /^amount per/i.test(row.label);
              return (
                <tr key={index} className="border-b border-border last:border-b-0">
                  {tableCells(row, columns).map((cell, i) => (
                    <td key={i} colSpan={cell.span}
                      className={`px-3 py-1 break-words ${i === 0 && !row.full && !head ? 'bg-bg' : ''} ${i > 0 ? 'border-l border-border text-right' : 'text-left'} ${cell.bold || head ? 'font-bold text-ink' : ''}`}>
                      {cell.side ? <span className="flex justify-between gap-2"><span>{cell.text}</span><span>{cell.side}</span></span> : cell.text}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {view.note && <p className="mt-1 text-[11px] text-muted">{view.note}</p>}
    </div>
  );
}

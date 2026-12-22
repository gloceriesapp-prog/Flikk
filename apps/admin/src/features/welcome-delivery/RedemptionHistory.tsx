'use client';
import { useState } from 'react';
export interface Redemption { id: string; customer_id: string | null; device_id: string | null; state: string; waived: number; created_at: string }
export interface HistoryCursor { before: string; beforeId: string }
export function RedemptionHistory({ initialRows, initialCursor, busy, onCorrect }: { initialRows: Redemption[]; initialCursor: HistoryCursor | null; busy: boolean; onCorrect: (row: Redemption) => void }) {
  const [rows,setRows] = useState(initialRows);
  const [cursor,setCursor] = useState(initialCursor);
  const [customer,setCustomer] = useState('');
  const [device,setDevice] = useState('');
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState('');
  const [activeFilters,setActiveFilters] = useState({ customer:'',device:'' });
  async function load(more: boolean) {
    setLoading(true); setError('');
    const filters = more ? activeFilters : { customer,device };
    const query = new URLSearchParams();
    for (const key of ['customer','device'] as const) if (filters[key]) query.set(key,filters[key].trim());
    if (more && cursor) { query.set('before',cursor.before); query.set('beforeId',cursor.beforeId); }
    try {
      const response=await fetch(`/api/welcome-delivery?${query}`, {cache:'no-store'}); const body=await response.json();
      if (!response.ok) throw new Error(body.error);
      setRows(previous => more ? [...previous,...body.history.filter((item: Redemption) => !previous.some(row => row.id===item.id))] : body.history);
      setCursor(body.nextCursor);setActiveFilters(filters);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load history.'); }
    finally {setLoading(false);}
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-2"><input aria-label="Customer ID filter" placeholder="Customer ID" value={customer} onChange={e=>setCustomer(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-xs" /><input aria-label="Device ID filter" placeholder="Device ID" value={device} onChange={e=>setDevice(e.target.value)} className="rounded-lg border border-border px-3 py-2 text-xs" /><button type="button" disabled={loading} onClick={()=>void load(false)} className="text-sm font-semibold text-blue-600">Search history</button></div>
    {error && <p role="status" className="text-sm text-red-600">{error}</p>}
    <div className="overflow-auto"><table className="w-full text-left text-xs"><caption className="mb-3 text-left text-sm font-semibold">Redemption history</caption><thead><tr>{['Customer','Device','State','Waived','Action'].map(label=><th key={label} className="p-2">{label}</th>)}</tr></thead><tbody>{rows.map(row=><tr key={row.id} className="border-t border-border"><td className="p-2">{row.customer_id ?? 'Deleted account'}</td><td className="p-2">{row.device_id ?? 'Phone only'}</td><td className="p-2">{row.state}</td><td className="p-2">₹{Number(row.waived).toFixed(2)}</td><td className="p-2">{row.state==='consumed'&&<button type="button" disabled={busy||loading} className="text-blue-600" onClick={()=>onCorrect(row)}>Restore with reason</button>}</td></tr>)}</tbody></table></div>
    {cursor && <button type="button" disabled={loading} onClick={()=>void load(true)} className="text-sm font-semibold text-blue-600">{loading ? 'Loading…' : 'Older redemptions'}</button>}
  </div>;
}

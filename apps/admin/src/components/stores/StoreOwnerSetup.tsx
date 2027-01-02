'use client';

// Shown on a store that has no owner yet ("setup pending").
import { useState } from 'react';
import { useRouter } from 'next/navigation';

const FIELD = 'w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-ink/15';

export function StoreOwnerSetup({ storeId, ownerName, missing }: { storeId: string; ownerName: string; missing: string[] }) {
  const router = useRouter();
  const [name, setName] = useState(ownerName);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function addOwner(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true); setError('');
    try {
      const response = await fetch(`/api/stores/${storeId}/owner`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ownerName: name, ownerPhone: phone }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'Could not add the owner.');
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not add the owner.');
    } finally { setSaving(false); }
  }

  // The owner's name is typed here, so it is not listed as missing.
  const stillNeeded = missing.filter(label => label !== "Owner's name");
  return (
    <form onSubmit={addOwner} className="card flex flex-col gap-3 p-5">
      <div>
        <h2 className="text-base font-semibold text-ink">Setup pending</h2>
        <p className="mt-1 text-xs text-muted">Customers cannot see this store. You can add its products now. To open it, fill in its details and add the owner, who must first sign in to the Partner app with this phone.</p>
      </div>
      {stillNeeded.length > 0 && <p className="text-xs font-medium text-danger">Still needed: {stillNeeded.join(', ')}.</p>}
      <div className="flex flex-col gap-3 sm:flex-row">
        <input className={FIELD} value={name} onChange={event => setName(event.target.value)} placeholder="Owner's full name" aria-label="Owner's name" />
        <input className={FIELD} value={phone} onChange={event => setPhone(event.target.value)} placeholder="Owner's login phone" aria-label="Owner's login phone" inputMode="tel" />
      </div>
      {error && <p className="text-sm font-medium text-danger">{error}</p>}
      <button type="submit" disabled={saving || !name.trim() || !phone.trim()} className="w-fit rounded-[10px] bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-strong disabled:opacity-50">
        {saving ? 'Adding…' : 'Add owner'}
      </button>
    </form>
  );
}

'use client';
import { useEffect, useState, type FormEvent } from 'react';
import LocationModal from '@/components/location/LocationModal';
import { commerceApi } from './api';
import type { Account, Address } from './types';
import { savedAddressId } from './checkout/choices';
export function AddressBook({
  account,
  selected,
  onSelect,
  disabled = false,
  autoSelect = true,
}: {
  account: Account;
  selected: Address | null;
  onSelect: (address: Address) => void;
  disabled?: boolean;
  /** Off where picking an address moves on to the next step. */
  autoSelect?: boolean;
}) {
  const [addresses, setAddresses] = useState<Address[]>([]),
    [adding, setAdding] = useState(false),
    [picker, setPicker] = useState(false),
    [pin, setPin] = useState<{ lat: number; lng: number } | null>(() => {
      try {
        const stored = JSON.parse(localStorage.getItem('gloceries_user_coords') ?? 'null');
        return stored && Number.isFinite(stored.lat) && Number.isFinite(stored.lng) ? stored : null;
      } catch {
        return null;
      }
    }),
    [area, setArea] = useState(() => {
      try {
        return localStorage.getItem('gloceries_user_location') ?? '';
      } catch {
        return '';
      }
    }),
    [house, setHouse] = useState(''),
    [landmark, setLandmark] = useState(''),
    [name, setName] = useState(account.name ?? ''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<Address[]>('/addresses', { signal: controller.signal })
      .then((data) => {
        setAddresses(data);
        if (autoSelect && !selected && data.length)
          onSelect(
            data.find((a) => a.id === savedAddressId()) ??
              data.find((a) => a.is_default) ??
              data[0],
          );
        if (!data.length) setAdding(true);
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : 'Could not load addresses.');
      });
    return () => controller.abort();
    // Address selection is initialized once per signed-in account, not per quote.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.phone]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!pin || busy) return;
    setBusy(true);
    setError('');
    try {
      const address = await commerceApi<Address>('/addresses', {
        method: 'POST',
        body: {
          label: 'Home',
          line1: house.trim(),
          landmark: landmark.trim(),
          recipient_name: name.trim(),
          recipient_phone: account.phone,
          latitude: pin.lat,
          longitude: pin.lng,
          map_address: area,
          make_default: addresses.length === 0,
        },
      });
      setAddresses((current) => [...current, address]);
      onSelect(address);
      setAdding(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save address.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="web-panel">
      <div className="web-section-heading">
        <h2>Delivering to</h2>
        <button className="web-link" disabled={disabled} onClick={() => setAdding(!adding)}>
          {adding ? 'Choose saved address' : '+ Add address'}
        </button>
      </div>
      {addresses.map((address) => (
        <label
          key={address.id}
          className={`web-address ${selected?.id === address.id ? 'selected' : ''}`}
        >
          <input
            type="radio"
            name="address"
            disabled={disabled}
            checked={selected?.id === address.id}
            onChange={() => onSelect(address)}
          />
          <span>
            <strong>{address.recipient_name}</strong>
            <small>
              {address.line1}
              {address.map_address ? `, ${address.map_address}` : ''}
              {address.landmark ? ` · ${address.landmark}` : ''}
            </small>
          </span>
        </label>
      ))}
      {adding && (
        <form className="web-form" onSubmit={save}>
          <label>
            Recipient name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
            />
          </label>
          <label>
            House / flat number / building name
            <input
              required
              value={house}
              onChange={(e) => setHouse(e.target.value)}
              maxLength={300}
            />
          </label>
          <label>
            Area / sector / locality
            <button type="button" className="web-secondary" onClick={() => setPicker(true)}>
              {area || 'Choose your delivery location'}
            </button>
          </label>
          <label>
            Landmark · optional
            <input value={landmark} onChange={(e) => setLandmark(e.target.value)} maxLength={200} />
          </label>
          <button className="web-primary" disabled={disabled || busy || !pin}>
            {busy ? 'Saving…' : 'Save address'}
          </button>
        </form>
      )}
      {error && (
        <p className="web-error" role="alert">
          {error}
        </p>
      )}
      <LocationModal
        isOpen={picker}
        onClose={() => setPicker(false)}
        currentLocation={area}
        isFirstVisit={false}
        onSelectLocation={(text, coords) => {
          if (coords) {
            setPin(coords);
            setArea(text);
            setPicker(false);
          } else setError('Choose a location with a map pin.');
        }}
      />
    </section>
  );
}

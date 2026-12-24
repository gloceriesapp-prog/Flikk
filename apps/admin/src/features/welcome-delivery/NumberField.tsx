import { field } from './types';

export function NumberField({ label, value, onChange, placeholder, whole = false }: {
  label: string; value: number | null; onChange: (value: number | null) => void; placeholder?: string; whole?: boolean;
}) {
  return <label className="space-y-1 text-sm text-muted"><span>{label}</span>
    <input className={field} type="number" min={0} step={whole ? 1 : 0.01} value={value ?? ''} placeholder={placeholder}
      onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))} />
  </label>;
}

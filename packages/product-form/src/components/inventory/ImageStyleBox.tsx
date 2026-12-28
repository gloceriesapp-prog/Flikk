'use client';

// The "Image style" box of the product form: Gemini logo removal, keep the
// original, or the standard cut-out. Admin adds the paid Premium option.

import { useEffect, useState, type ReactNode } from 'react';
import { categoryPreset, type PresetId } from '../../lib/photoroomPresets';

export type ImageStyleChoice = { style: 'standard' } | { style: 'none' } | { style: 'premium'; preset: PresetId; color: string | null };

export function StyleRadios({ premium, onChange, disabled, none = false, onNone, noneEnabled = false, busy = false, showPremium = true }: { premium: boolean; onChange: (premium: boolean) => void; disabled?: boolean; none?: boolean; onNone?: () => void; noneEnabled?: boolean; busy?: boolean; showPremium?: boolean }) {
  return (
    <div className="flex flex-wrap gap-2">
      {onNone && <button type="button" aria-pressed={none} disabled={busy || !noneEnabled} onClick={onNone}
        className={`rounded-[10px] border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${none ? 'border-brand bg-brand/10 text-ink' : 'border-border text-muted hover:text-ink'}`}>None (keep original)</button>}
      {(showPremium ? [false, true] : [false]).map((value) => (
        <button
          key={String(value)}
          type="button"
          disabled={busy || (value && disabled)}
          aria-pressed={premium === value && !none}
          onClick={() => onChange(value)}
          className={`rounded-[10px] border px-3 py-1.5 text-xs font-medium transition disabled:opacity-40 ${premium === value && !none ? 'border-brand bg-brand/10 text-ink' : 'border-border text-muted hover:text-ink'}`}
        >
          {value ? 'Premium background (Photoroom)' : 'Standard (rembg, default)'}
        </button>
      ))}
    </div>
  );
}
export interface ImageStyleBoxProps {
  value: ImageStyleChoice;
  category?: string;
  onChange: (value: ImageStyleChoice) => void;
  disabled?: boolean;
  removeGeminiWatermark?: boolean;
  onRemoveGeminiWatermarkChange?: (enabled: boolean) => void;
}

export function ImageStyleBox({ value, category, onChange, disabled = false, removeGeminiWatermark = false, onRemoveGeminiWatermarkChange, showPremium = false, premiumDisabled = false, children }: ImageStyleBoxProps & { showPremium?: boolean; premiumDisabled?: boolean; children?: ReactNode }) {
  const [originalsEnabled, setOriginalsEnabled] = useState(false);
  useEffect(() => {
    if (originalsEnabled) return;
    let active = true;
    let checking = false;
    // Refresh readiness without discarding an unsaved product form.
    const checkReadiness = () => {
      if (checking) return;
      checking = true;
      void fetch('/api/product-images/original', { cache: 'no-store' })
        .then(res => res.ok ? res.json() : null)
        .then(result => { if (active && result?.enabled === true) setOriginalsEnabled(true); })
        .catch(() => {})
        .finally(() => { checking = false; });
    };
    checkReadiness();
    const retry = window.setInterval(checkReadiness, 10000);
    window.addEventListener('focus', checkReadiness);
    return () => {
      active = false;
      window.clearInterval(retry);
      window.removeEventListener('focus', checkReadiness);
    };
  }, [originalsEnabled]);
  const premium = value.style === 'premium';
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-border p-3">
      <p className="text-xs font-semibold text-ink">Image style</p>
      {onRemoveGeminiWatermarkChange && (
        <div className="rounded-xl border border-border bg-white p-3">
          <label className="flex items-center gap-2 text-sm font-medium text-ink">
            <input type="checkbox" checked={removeGeminiWatermark} disabled={disabled} onChange={event => onRemoveGeminiWatermarkChange(event.target.checked)} />
            Remove Gemini watermark
          </label>
          <p className="mt-1 text-xs leading-5 text-muted">Turn on before choosing photos, or use Clean current photo in Edit. Removes the visible Gemini logo before crop and upload. Only the logo itself is changed. Check the preview before confirming. Images without a detected logo stay unchanged; your background choice below still applies.</p>
        </div>
      )}
      <StyleRadios
        premium={premium}
        none={value.style === 'none'} onNone={() => onChange({ style: 'none' })} noneEnabled={originalsEnabled}
        busy={disabled} showPremium={showPremium}
        disabled={premiumDisabled && !premium}
        onChange={(next) => onChange(next ? { style: 'premium', preset: categoryPreset(category), color: null } : { style: 'standard' })}
      />
      {children}
      <p className="text-[11px] text-muted">None keeps the uploaded background and composition. File-size optimization still applies.</p>
      {!originalsEnabled && <p className="text-[11px] text-muted">Keep original will be available after the pending photo-processing update.</p>}
    </div>
  );
}

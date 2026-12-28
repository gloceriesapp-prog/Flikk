export function LiveSwitch({ name, live, disabled, onToggle }: { name: string; live: boolean; disabled?: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={live} aria-label={`Show ${name} in the app`} disabled={disabled}
      onClick={event => { event.stopPropagation(); onToggle(); }}
      onKeyDown={event => event.stopPropagation()}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-40 ${live ? 'bg-success' : 'bg-slate-300'}`}>
      <span className={`absolute left-0 top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${live ? 'translate-x-[18px]' : 'translate-x-0.5'}`} />
    </button>
  );
}

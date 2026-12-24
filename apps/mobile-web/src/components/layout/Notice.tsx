export function Notice({ icon, title, body, children }: { icon: string; title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="px-8 pt-16 pb-8 text-center">
      <p className="text-[44px]" aria-hidden="true">
        {icon}
      </p>
      <h2 className="mt-2 text-[17px] font-bold">{title}</h2>
      <p className="mt-1 text-[13px] text-ink-3">{body}</p>
      {children}
    </div>
  );
}

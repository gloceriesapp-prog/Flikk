import type { ReactNode } from 'react';

/** Empty and error states. */
export function Notice({
  title,
  text,
  onAction,
  children,
}: {
  title: string;
  text: string;
  onAction?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="web-empty" role={onAction ? 'alert' : undefined}>
      <h2>{title}</h2>
      <p>{text}</p>
      {onAction && (
        <button type="button" className="web-primary" onClick={onAction}>
          Try again
        </button>
      )}
      {children}
    </div>
  );
}

export function GridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="shop-grid" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="shop-skeleton" />
      ))}
    </div>
  );
}

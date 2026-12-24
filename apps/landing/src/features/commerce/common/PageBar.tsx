'use client';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { ChevronLeftIcon } from '@/components/icons/iconly';

/** Phone title bar: back, title, one optional action. */
export function PageBar({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="shop-pagebar">
      <button
        type="button"
        aria-label="Back"
        onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      >
        <ChevronLeftIcon size={22} />
      </button>
      <div>
        <strong>{title}</strong>
        {subtitle && <small>{subtitle}</small>}
      </div>
      {action}
    </div>
  );
}

'use client';

// The tabs of the sidebar entry you are in, from the same list as the sidebar.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { findNavItem, isWithin } from '@/lib/nav';

export function SectionTabs() {
  const pathname = usePathname();
  const tabs = findNavItem(pathname)?.tabs;
  if (!tabs) return null;
  return (
    <nav aria-label="Section" className="flex shrink-0 flex-wrap gap-2 border-b border-border bg-white px-8 py-2.5">
      {tabs.map((tab) => {
        const active = isWithin(pathname, tab.href);
        return (
          <Link key={tab.href} href={tab.href} aria-current={active ? 'page' : undefined}
            className={`rounded-xl px-4 py-1.5 text-sm font-semibold ${active ? 'bg-brand text-white' : 'bg-canvas text-ink hover:bg-accent'}`}>
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}

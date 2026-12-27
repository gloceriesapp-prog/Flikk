import Link from 'next/link';

export function CategoryNavigation({ active }: { active: 'catalogue' | 'quick' | 'banners' | 'builder' }) {
  return (
    <nav
      aria-label="Category management"
      className="flex flex-wrap gap-2 border-b border-border pb-3"
    >
      <Link
        href="/categories"
        aria-current={active === 'catalogue' ? 'page' : undefined}
        className={`rounded-xl px-4 py-2 text-sm font-semibold ${active === 'catalogue' ? 'bg-brand text-white' : 'bg-canvas text-ink'}`}
      >
        Catalogue categories
      </Link>
      <Link
        href="/home-categories"
        aria-current={active === 'quick' ? 'page' : undefined}
        className={`rounded-xl px-4 py-2 text-sm font-semibold ${active === 'quick' ? 'bg-brand text-white' : 'bg-canvas text-ink'}`}
      >
        Quick categories
      </Link>
      <Link href="/home-content" aria-current={active === 'builder' ? 'page' : undefined}
        className={`rounded-xl px-4 py-2 text-sm font-semibold ${active === 'builder' ? 'bg-brand text-white' : 'bg-canvas text-ink'}`}>
        Page builder
      </Link>
      <Link href="/quick-category-banners" aria-current={active === 'banners' ? 'page' : undefined}
        className={`rounded-xl px-4 py-2 text-sm font-semibold ${active === 'banners' ? 'bg-brand text-white' : 'bg-canvas text-ink'}`}>
        Header banners
      </Link>
    </nav>
  );
}

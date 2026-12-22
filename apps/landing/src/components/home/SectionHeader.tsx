import Link from 'next/link';

export function SectionHeader({ title, href, linkLabel = 'See all' }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="home-section-head">
      <h2>{title}</h2>
      {href && (
        <Link href={href} className="home-section-link">
          {linkLabel} <span aria-hidden>›</span>
        </Link>
      )}
    </div>
  );
}

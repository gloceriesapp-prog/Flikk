import Link from 'next/link';
import { ChevronRightIcon } from '@/components/icons/iconly';

export function SectionHeader({ title, href, linkLabel = 'See all' }: { title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="home-section-head">
      <h2>{title}</h2>
      {href && (
        <Link href={href} className="home-section-link">
          {linkLabel} <ChevronRightIcon size={14} />
        </Link>
      )}
    </div>
  );
}

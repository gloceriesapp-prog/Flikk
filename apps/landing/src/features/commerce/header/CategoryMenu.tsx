'use client';
// "Category" in the header: a list of every category, from the admin's groups.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ChevronDownIcon } from '@/components/icons/iconly';
import { useCategorySections } from '../catalogue/useCategorySections';

export function CategoryMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const { sections } = useCategorySections();

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div className="gl-header-category" ref={box}>
      <button ref={button} type="button" className="gl-header-action" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span>Category</span>
        <ChevronDownIcon size={14} />
      </button>
      {open && (
        <nav className="gl-category-menu" aria-label="Categories">
          {sections.map((section) => (
            <div key={section.id}>
              <h2>{section.name}</h2>
              <ul>
                {section.categories.map((category) => (
                  <li key={category.id}>
                    <Link href={`/shop?category=${encodeURIComponent(category.id)}`} onClick={() => setOpen(false)}>
                      {category.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <Link href="/categories" className="gl-category-all" onClick={() => setOpen(false)}>
            See all categories
          </Link>
        </nav>
      )}
    </div>
  );
}

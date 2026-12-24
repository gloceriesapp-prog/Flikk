// Category groups as admin arranges them in the app (Fresh, Kitchen Staples,
// Snacks & Drinks…): a heading per group, then image tiles that open the shop
// filtered to that category.
import Image from 'next/image';
import Link from 'next/link';
import type { HomeCategorySection } from '@/features/commerce/catalogue/useCategorySections';

export function CategorySections({ sections }: { sections: HomeCategorySection[] }) {
  if (sections.length === 0) return null;
  return (
    <div className="home-section" id="categories">
      {sections.map((section) => (
        <section key={section.id} className="home-category-group" aria-label={section.name}>
          <h2 className="home-category-title">{section.name}</h2>
          <ul className="home-category-grid">
            {section.categories.map((category) => (
              <li key={category.id}>
                <Link href={`/shop?category=${category.id}`} className="home-category-tile">
                  <span className="home-category-photo">
                    {category.image_url && (
                      <Image src={category.image_url} alt="" fill sizes="(max-width:640px) 28vw, 132px" className="object-contain p-2" />
                    )}
                  </span>
                  <span className="home-category-name">{category.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

import Image from "next/image";
import Link from "next/link";
import type { Category, CategoryGroup } from "@/lib/api";
import { allowedImage } from "@/lib/imageHosts";

// Under the search bar: a title per admin category group, then a 4-across
// grid of category tiles (picture on a soft card, name underneath).
export function CategoryGroups({ groups }: { groups: CategoryGroup[] }) {
  return (
    <div className="px-4 pt-2">
      {groups.map((group) => (
        <section key={group.id} className="mt-4" aria-label={group.name}>
          <h2 className="text-[18px] leading-6 font-extrabold tracking-[-0.03em]">{group.name}</h2>
          <ul className="mt-3 grid grid-cols-4 gap-x-2.5 gap-y-4">
            {group.categories.map((category) => (
              <li key={category.id}>
                <CategoryTile category={category} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function CategoryTile({ category }: { category: Category }) {
  const src = allowedImage(category.image_url);
  return (
    <Link href={`/categories/${category.id}`} className="press flex flex-col items-center gap-1.5 text-center">
      <span className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#EEF4F9]">
        {src && <Image src={src} alt="" fill sizes="(max-width: 480px) 25vw, 110px" className="object-contain p-1.5" />}
      </span>
      <span className="line-clamp-2 text-[12.5px] leading-[15px] font-semibold tracking-[-0.02em] text-ink-2">{category.name}</span>
    </Link>
  );
}

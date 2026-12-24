import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/lib/api";

export function CategoryGrid({ categories, title = "Shop by category" }: { categories: Category[]; title?: string }) {
  return (
    <section className="mt-6 px-4" aria-label={title}>
      <h2 className="text-[19px] leading-6 font-extrabold tracking-[-0.03em]">{title}</h2>
      <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4">
        {categories.map((category) => (
          <Link key={category.id} href={`/categories/${category.id}`} className="press flex flex-col items-center gap-1.5 text-center">
            <span className="relative aspect-[76/86] w-full overflow-hidden rounded-2xl bg-mist">
              {category.image_url && <Image src={category.image_url} alt="" fill sizes="100px" className="object-contain p-1" />}
            </span>
            <span className="line-clamp-2 text-[13px] leading-[16px] font-semibold tracking-[-0.025em] text-ink-2">{category.name}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

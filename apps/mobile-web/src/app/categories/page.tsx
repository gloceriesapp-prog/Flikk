import type { Metadata } from "next";
import { getCategories } from "@/lib/api";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { PageHeader } from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "All categories — Gloceries" };

export default async function CategoriesPage() {
  const categories = await getCategories().catch(() => []);
  return (
    <main>
      <PageHeader title="All categories" />
      <CategoryGrid categories={categories} title="Everything we deliver" />
    </main>
  );
}

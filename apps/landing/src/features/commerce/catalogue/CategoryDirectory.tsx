'use client';
import { useWebHome } from '@/components/home/useWebHome';
import { CategorySections } from '@/components/home/categories/CategorySections';
import { GridSkeleton, Notice } from '../common/Notice';
import { useCategorySections } from './useCategorySections';

export function CategoryDirectory() {
  useWebHome(); // applies the admin category colour
  const { sections, loading, failed, retry } = useCategorySections();
  if (loading) return <GridSkeleton />;
  if (failed)
    return <Notice title="Categories could not load" text="Check your connection." onAction={retry} />;
  if (!sections.length) return <Notice title="No categories yet" text="Please check back soon." />;
  return (
    <>
      <h1 className="sr-only">Shop by category</h1>
      <CategorySections sections={sections} />
    </>
  );
}

'use client';
// The category groups admin arranges (public, no location needed).
import { useEffect, useState } from 'react';
import { commerceApi } from '../api';

export interface HomeCategory {
  id: string;
  name: string;
  image_url: string | null;
  source_categories: string[];
}
export interface HomeCategorySection {
  id: string;
  name: string;
  show_on_home: boolean;
  categories: HomeCategory[];
}

export function useCategorySections() {
  const [sections, setSections] = useState<HomeCategorySection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    commerceApi<HomeCategorySection[]>('/category-sections', { signal: controller.signal })
      .then((rows) => {
        setFailed(false);
        setSections(rows.filter((s) => s.show_on_home && s.categories.length));
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [attempt]);
  return { sections: sections ?? [], loading: !sections && !failed, failed, retry: () => setAttempt((n) => n + 1) };
}

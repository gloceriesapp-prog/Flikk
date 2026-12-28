'use client';

// Lives in packages/product-form, shared with the catalogue site. Admin may
// also add new ones from here.
import type { ComponentProps } from 'react';
import { CataloguePicker as Shared } from '../../../../../packages/product-form/src/components/inventory/CataloguePicker';
import { fetchCatalogueTree } from '@/lib/supabase/subcategories';

export type { CataloguePlacement } from '../../../../../packages/product-form/src/components/inventory/CataloguePicker';

export function CataloguePicker(props: Omit<ComponentProps<typeof Shared>, 'loadTree' | 'allowCreate'>) {
  return <Shared {...props} allowCreate loadTree={fetchCatalogueTree} />;
}

'use client';

// Admin's Add product: the form shared with the catalogue site
// (packages/product-form), with everything admin may do switched on.

import type { ComponentProps } from 'react';
import { ProductForm } from '../../../../../packages/product-form/src/components/inventory/AddProductModal';
import { ImageStyleChoiceField } from './PremiumImagePanel';
import { HomeSectionChecklist, useHomeSectionChoice } from '@/components/home/HomeSectionChecklist';
import { fetchCatalogueTree } from '@/lib/supabase/subcategories';

type Props = Omit<ComponentProps<typeof ProductForm>, 'loadTree' | 'allowCreate' | 'renderImageStyle' | 'homeSections' | 'className'>;

export function AddProductModal(props: Props) {
  const homeChoice = useHomeSectionChoice(undefined, props.quickTabTitle === undefined);
  return (
    <ProductForm {...props} allowCreate loadTree={fetchCatalogueTree}
      renderImageStyle={(style) => <ImageStyleChoiceField {...style} />}
      homeSections={{ keys: homeChoice.keys, panel: <HomeSectionChecklist choice={homeChoice} compact /> }} />
  );
}

'use client';

// Lives in packages/product-form, shared with the catalogue site. Admin may
// also add new ones from here.
import type { ComponentProps } from 'react';
import { BrandPicker as Shared } from '../../../../../packages/product-form/src/components/inventory/BrandPicker';

export function BrandPicker(props: Omit<ComponentProps<typeof Shared>, 'allowCreate'>) {
  return <Shared {...props} allowCreate />;
}

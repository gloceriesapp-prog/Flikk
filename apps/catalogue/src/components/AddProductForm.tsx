'use client';

// Admin's Add product form (packages/product-form). Editors choose brands and
// sub-categories but cannot create them, and have no Home or premium options.
import { useCallback, useEffect, useMemo } from 'react';
import { ProductForm } from '../../../../packages/product-form/src/components/inventory/AddProductModal';
import type { CopySource } from '../../../../packages/product-form/src/lib/copySource';
import { api, type Options } from './types';
import './product-form.css';

export function AddProductForm({ options, defaultStoreId, onClose, onSaved }: {
  options: Options; defaultStoreId: string; onClose: () => void; onSaved: (message: string) => void;
}) {
  // The form starts on the first store: put the one being browsed first.
  const stores = useMemo(() => [...options.stores].sort((a, b) => Number(b.id === defaultStoreId) - Number(a.id === defaultStoreId)), [options.stores, defaultStoreId]);
  const loadTree = useCallback(async () => options.categories.map((category) => ({
    id: category.id, name: category.name,
    subCategories: options.subCategories.filter((sub) => sub.category_id === category.id).map(({ id, name }) => ({ id, name })),
  })), [options]);
  const searchCopySources = useCallback((query: string, signal: AbortSignal) =>
    api<CopySource[]>(`/api/products/copy?q=${encodeURIComponent(query)}`, { signal }), []);
  // The form and its crop window open on <body>, so admin's theme goes there.
  useEffect(() => {
    document.body.classList.add('admin-form');
    return () => document.body.classList.remove('admin-form');
  }, []);
  return (
    <>
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@100..900&display=swap" />
      <ProductForm stores={stores} existingProducts={[]} loadTree={loadTree} searchCopySources={searchCopySources} onClose={onClose} pasteJson
        onAdd={async (product, _homeKeys, _imageStyle, pasted) => {
          const saved = await api<{ id: string; warning?: string }>('/api/products/form', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...product, nameKn: pasted?.nameKn }) });
          onSaved(saved.warning ?? 'Added. Customers will see it after admin approves it.');
        }} />
    </>
  );
}

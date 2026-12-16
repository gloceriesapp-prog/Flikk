'use client';

import { useState } from 'react';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
import type { SubCategory } from '@/lib/supabase/subcategories';

interface Props {
  subCategory?: SubCategory;
  disabled: boolean;
  onSave: (name: string, imageUrl: string) => Promise<boolean>;
  onDelete?: () => void;
}

export function SubCategoryEditorRow({ subCategory, disabled, onSave, onDelete }: Props) {
  const [name, setName] = useState(subCategory?.name ?? '');
  const [imageUrl, setImageUrl] = useState(subCategory?.imageUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const changed = name.trim() !== subCategory?.name || imageUrl !== (subCategory?.imageUrl ?? '');

  return (
    <form onSubmit={async (event) => {
      event.preventDefault();
      if (disabled || uploading || !name.trim()) return;
      if (await onSave(name.trim(), imageUrl) && !subCategory) {
        setName('');
        setImageUrl('');
      }
    }}>
      <fieldset disabled={disabled} className="flex min-w-0 gap-3 rounded-2xl border border-border bg-card p-3 disabled:opacity-60">
        <div className="flex shrink-0 flex-col gap-1">
          <span className="text-xs font-medium text-muted">Sidebar image</span>
          <ProductImageUpload small bucket="category-images" imageUrl={imageUrl || undefined}
            label={`Upload image for ${subCategory?.name ?? 'new sub-category'}`}
            onChange={(url) => setImageUrl(url)} onUploadingChange={setUploading} />
          {imageUrl && <button type="button" disabled={uploading} onClick={() => setImageUrl('')}
            className="text-xs text-muted underline">Clear image</button>}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted">
            {subCategory ? 'Sub-category name' : 'New sub-category name'}
            <input value={name} onChange={(event) => setName(event.target.value)} required
              placeholder="e.g. Vegetables" maxLength={120}
              className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-brand/20" />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={disabled || uploading || !name.trim() || (!!subCategory && !changed)}
              className="rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-40">
              {uploading ? 'Uploading…' : subCategory ? 'Save changes' : 'Add sub-category'}
            </button>
            {onDelete && <button type="button" disabled={uploading} onClick={onDelete}
              className="text-xs font-medium text-danger underline">Remove</button>}
          </div>
        </div>
      </fieldset>
    </form>
  );
}

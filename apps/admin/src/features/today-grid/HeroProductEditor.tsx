'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { saveProductHomeSections } from '@/components/home/HomeSectionChecklist';
import type { ImageStyleChoice } from '@/components/inventory/PremiumImagePanel';
import { toast } from '@/components/ui/Toast';
import { fetchStoreOptions, type StoreOption } from '@/lib/supabase/products';
import type { NewProductInput, Product } from '@/lib/types';
import { imageSlotsFor, type ItemConfig, type ItemId } from '@/lib/home/todayGrid';
import { PhotoSlotsEditor } from './PhotoSlotsEditor';

const EditProductModal = dynamic(() => import('@/components/inventory/EditProductModal').then(module => module.EditProductModal));
const AddProductModal = dynamic(() => import('@/components/inventory/AddProductModal').then(module => module.AddProductModal));

export function HeroProductEditor({ id, images, products, onChange, onProductUpdated, onUploadingChange }: {
  id: ItemId; images: ItemConfig['images']; products: Product[];
  onChange: (images: ItemConfig['images']) => void;
  onProductUpdated: (product: Product) => void;
  onUploadingChange: (slot: string, uploading: boolean) => void;
}) {
  const [stores, setStores] = useState<StoreOption[] | null>(null);
  const [editing, setEditing] = useState<Product | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [premiumStart, setPremiumStart] = useState<Extract<ImageStyleChoice, { style: 'premium' }> | undefined>();

  async function open(product?: Product) {
    setError(null); setLoading(true);
    try {
      const options = stores ?? await fetchStoreOptions();
      if (!options.length) throw new Error('Add a store before creating a product.');
      setStores(options); if (product) setEditing(product); else setAdding(true);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load stores.'); }
    finally { setLoading(false); }
  }
  async function placement(productId: string, keys: string[] | null) {
    if (!keys?.length) return;
    try { await saveProductHomeSections(productId, keys); }
    catch { toast.error('Product saved', 'Its Home section placement could not be updated. Please retry from Products.'); }
  }
  async function save(updated: Product, homeKeys: string[] | null) {
    const response = await fetch(`/api/products/${updated.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(updated) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? 'Could not save product prices.');
    onProductUpdated(body as Product); setEditing(null); setPremiumStart(undefined);
    await placement(updated.id, homeKeys);
  }
  async function add(input: NewProductInput, homeKeys: string[], style: ImageStyleChoice) {
    const picked = images.mode === 'picked' ? images.productIds : [];
    if (picked.length >= imageSlotsFor(id)) throw new Error('The hero already has four products. Remove a slide before adding another.');
    const response = await fetch('/api/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const body = await response.json();
    if (!response.ok) throw new Error(body.error ?? 'Could not create the product.');
    const created = body as Product;
    onProductUpdated(created); setAdding(false);
    onChange({ mode: 'picked', productIds: [...picked, created.id], ...(images.mode === 'picked' ? { displayPrices: images.displayPrices } : {}), photos: { ...(images.mode === 'picked' ? images.photos : {}), ...(created.imageUrl ? { [created.id]: created.imageUrl } : {}) } });
    if (style.style === 'premium' && created.imageUrl) { setEditing(created); setPremiumStart(style); }
    await placement(created.id, homeKeys);
  }
  return <div className="flex flex-col gap-2">
    <PhotoSlotsEditor id={id} images={images} products={products} onChange={onChange}
      onUploadingChange={onUploadingChange} onAddProduct={() => { if (!loading) void open(); }} onEditProduct={product => { if (!loading) void open(product); }} />
    {loading && <p className="text-xs text-muted">Opening product editor…</p>}
    {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    {adding && stores && <AddProductModal stores={stores} existingProducts={products} onClose={() => setAdding(false)} onAdd={add} />}
    {editing && stores && <EditProductModal product={editing} stores={stores} premiumStart={premiumStart} onClose={() => { setEditing(null); setPremiumStart(undefined); }} onSave={save} />}
  </div>;
}

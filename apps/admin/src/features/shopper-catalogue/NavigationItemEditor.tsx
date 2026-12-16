'use client';
import {useState} from 'react';
import {Save} from '@/components/icons';
import {ProductImageUpload} from '@/components/inventory/ProductImageUpload';
import type {NavigationKind} from '../../../../../packages/category-navigation/settings.cjs';
import type {EditorItem,NavigationChange} from './types';

export function NavigationItemEditor({item,kind,busy,onSave}:{item:EditorItem;kind:NavigationKind;busy:boolean;onSave:(change:NavigationChange)=>Promise<void>}){
 const [name,setName]=useState(item.name),[imageUrl,setImageUrl]=useState(item.customImageUrl??''),[home,setHome]=useState(item.showOnHome),[uploading,setUploading]=useState(false);
 const changed=name.trim()!==item.name||imageUrl!==(item.customImageUrl??'')||home!==item.showOnHome;
 const images=kind!=='main';
 return <form onSubmit={async e=>{e.preventDefault();if(!changed||busy||uploading)return;await onSave({kind,id:item.id,name:name.trim(),...(images?{imageUrl:imageUrl||null}:{}),...(kind!=='sidebar'?{showOnHome:home}:{})});}}>
  <fieldset disabled={busy} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border bg-white p-4 disabled:opacity-60 sm:flex-row">
   {images&&<div className="flex shrink-0 flex-col items-start gap-2">
    <ProductImageUpload small bucket="category-images" imageUrl={imageUrl||item.imageUrl||undefined} label={`Upload ${kind==='sidebar'?'sidebar':'category'} image for ${item.name}`} onChange={url=>setImageUrl(url)} onUploadingChange={setUploading}/>
    {imageUrl&&<button type="button" disabled={uploading} onClick={()=>setImageUrl('')} className="text-xs text-muted underline">Use automatic image</button>}
   </div>}
   <div className="min-w-0 flex-1 space-y-3">
    <label className="block space-y-1.5 text-xs font-medium text-muted"><span>{kind==='main'?'Main heading':kind==='category'?'Category heading':'Sidebar text'}</span>
     <input required maxLength={80} value={name} onChange={e=>setName(e.target.value)} className="w-full rounded-xl border border-border bg-canvas px-3 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"/>
    </label>
    {kind==='sidebar'?<p className="text-xs text-muted">{item.productCount} {item.productCount===1?'product':'products'}{item.productCount===0?' · Visible in the sidebar; available once products are added.':''}</p>:<label className="flex items-center gap-2 text-xs text-ink"><input type="checkbox" checked={home} onChange={e=>setHome(e.target.checked)} className="accent-[#F81947]"/>Show on Home</label>}
    <button type="submit" disabled={busy||uploading||!changed||!name.trim()} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-strong disabled:opacity-40"><Save size={14}/>{uploading?'Uploading…':busy?'Saving…':'Save changes'}</button>
   </div>
  </fieldset>
 </form>;
}

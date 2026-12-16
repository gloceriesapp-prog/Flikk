'use client';
import Link from 'next/link';
import Image from 'next/image';
import {useCallback,useEffect,useRef,useState} from 'react';
import {ChevronRight,Image as ImageIcon,Settings} from '@/components/icons';
import {CategoryNavigation} from '@/features/quick-categories/CategoryNavigation';
import {NavigationItemEditor} from './NavigationItemEditor';
import type {CatalogueNavigation,EditorItem,NavigationChange} from './types';

const rowKey=(item:EditorItem)=>`${item.id}:${item.name}:${item.customImageUrl??''}:${item.showOnHome}`;
export function ShopperCatalogueManager(){
 const [data,setData]=useState<CatalogueNavigation|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[notice,setNotice]=useState<string|null>(null);
 const [selectedMain,setMain]=useState(''),[selectedCategory,setCategory]=useState('');const lock=useRef(false);
 const load=useCallback(async()=>{setLoading(true);setError(null);try{const r=await fetch('/api/catalogue-navigation',{cache:'no-store'});const body=await r.json();if(!r.ok)throw Error(body.error??'Could not load categories.');setData(body);}catch(err){setError(err instanceof Error?err.message:'Could not load categories.');}finally{setLoading(false);}},[]);
 useEffect(()=>{void Promise.resolve().then(load);},[load]);
 async function save(change:NavigationChange){
  if(lock.current||!data)return;lock.current=true;setBusy(true);setError(null);setNotice(null);
  try{
   const r=await fetch('/api/catalogue-navigation',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...change,revision:data.revision})});
   const body=await r.json();if(!r.ok)throw Error(body.error??'Could not save changes.');
   // Reload the canonical shared hierarchy after the fenced save; preserve
   // draft fields on unrelated rows through their stable content keys.
   const fresh=await fetch('/api/catalogue-navigation',{cache:'no-store'});const next=await fresh.json();if(!fresh.ok)throw Error('Saved, but refresh failed. Reload categories to see the saved changes.');
   setData(next);setNotice('Saved. The app uses these headings and sidebar images.');
  }catch(err){setError(err instanceof Error?err.message:'Could not save changes.');}finally{lock.current=false;setBusy(false);}
 }
 const main=data?.sections.find(s=>s.id===selectedMain)??data?.sections[0];
 const category=main?.categories.find(c=>c.id===selectedCategory)??main?.categories[0];
 const counts=data?{categories:data.sections.reduce((n,s)=>n+s.categories.length,0),groups:data.sections.flatMap(s=>s.categories).reduce((n,c)=>n+c.groups.length,0)}:null;
 return <div className="flex flex-col gap-5">
  <CategoryNavigation active="catalogue"/>
  <header className="flex flex-wrap items-start justify-between gap-4">
   <div><h1 className="page-title">Categories</h1><p className="mt-1 text-sm text-muted">Main heading, category heading, then subcategories in the app sidebar.</p>
    {counts&&<p className="mt-2 text-xs font-medium text-ink-soft">{data!.sections.length} main headings · {counts.categories} categories · {counts.groups} sidebar items</p>}
   </div>
   <Link href="/categories/filing" className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium text-muted"><Settings size={15}/>Product filing (advanced)</Link>
  </header>
  {error&&<div role="alert" className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-danger">{error} <button type="button" disabled={busy} onClick={()=>void load()} className="font-semibold underline">Reload</button></div>}
  {notice&&<p role="status" className="rounded-2xl bg-brand-soft px-4 py-3 text-sm text-brand">{notice}</p>}
  {loading&&!data?<div role="status" className="card p-8 text-sm text-muted">Loading category hierarchy…</div>:null}
  {data&&main&&category&&<>
   <section aria-label="Main headings" className="card p-4">
    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">1. Main heading</p>
    <div role="tablist" aria-label="Main headings" className="grid gap-3 sm:grid-cols-3">
     {data.sections.map(s=><button type="button" role="tab" aria-selected={s.id===main.id} key={s.id} onClick={()=>{setMain(s.id);setCategory(s.categories[0]?.id??'');}} className={`rounded-2xl border p-4 text-left transition ${s.id===main.id?'border-brand bg-brand-soft':'border-border bg-canvas hover:border-brand/30'}`}>
      <span className="block text-sm font-semibold text-ink">{s.name}</span><span className="mt-1 block text-xs text-muted">{s.categories.length} categories · {s.productCount} products</span>
     </button>)}
    </div>
    <details className="mt-4 text-xs text-muted"><summary className="cursor-pointer font-medium">Edit {main.name} heading</summary><div className="mt-3"><NavigationItemEditor key={rowKey(main)} item={main} kind="main" busy={busy} onSave={save}/></div></details>
   </section>
   <div className="grid items-start gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
    <aside className="card p-3" aria-label="Categories under main heading">
     <p className="px-2 pb-3 pt-1 text-xs font-semibold uppercase tracking-wide text-muted">2. Category heading</p>
     <div className="space-y-2">{main.categories.map(c=><button type="button" key={c.id} onClick={()=>setCategory(c.id)} aria-pressed={c.id===category.id} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${c.id===category.id?'border-brand bg-brand-soft':'border-transparent hover:bg-canvas'}`}>
      {c.imageUrl? <Image unoptimized src={c.imageUrl} width={44} height={44} alt="" className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain"/>:<span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-canvas"><ImageIcon size={19} className="text-muted"/></span>}
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink">{c.name}</span><span className="mt-1 block text-xs text-muted">{c.groups.length} sidebar items</span></span><ChevronRight size={15} className="shrink-0 text-muted"/>
     </button>)}</div>
    </aside>
    <div className="min-w-0 space-y-5">
     <section className="card p-4 sm:p-5">
      <p className="mb-1 text-xs text-muted">{main.name} / {category.name}</p><h2 className="mb-4 text-lg font-semibold text-ink">{category.name}</h2>
      <NavigationItemEditor key={rowKey(category)} item={category} kind="category" busy={busy} onSave={save}/>
      <p className="mt-3 text-xs text-muted">The category image also appears on the first “All” sidebar item.</p>
     </section>
     <section className="card p-4 sm:p-5" aria-label="Sidebar subcategories">
      <h2 className="text-sm font-semibold text-ink">3. Subcategories · Sidebar</h2>
      <p className="mb-4 mt-1 text-xs leading-5 text-muted">All stays first. Add an image and edit the text for each sidebar item below. Square images around 500 × 500 px work well; transparent backgrounds are supported.</p>
      <div className="grid items-start gap-3 xl:grid-cols-2">{category.groups.map(group=><NavigationItemEditor key={rowKey(group)} item={group} kind="sidebar" busy={busy} onSave={save}/>)}</div>
     </section>
    </div>
   </div>
  </>}
 </div>;
}

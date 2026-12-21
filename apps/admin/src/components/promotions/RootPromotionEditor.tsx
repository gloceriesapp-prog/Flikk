'use client';
import { ProductImageUpload } from '@/components/inventory/ProductImageUpload';
const PREFIX = 'app.rootPromotion.';
const INPUT = 'w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink';
export function RootPromotionEditor({copy,onChange}:{copy:Record<string,string>;onChange:(key:string,value:string)=>void}) {
 const get=(key:string)=>copy[PREFIX+key]??'';
 const change=(key:string,value:string)=>onChange(PREFIX+key,value);
 return <section className="card space-y-4 p-5" aria-labelledby="root-promotion-heading">
  <div><h2 id="root-promotion-heading" className="text-base font-semibold text-ink">Root promotional sheet</h2><p className="mt-1 text-xs text-muted">An image-led promotion at the bottom of the customer app. It stays open until Close or the action button is tapped. Save with the page’s Save button below.</p></div>
  <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" checked={get('enabled')==='true'} onChange={e=>change('enabled',String(e.target.checked))}/>Enable promotion</label>
  <div className="grid gap-4 md:grid-cols-2">
   <label className="space-y-1 text-xs font-medium">Campaign ID<input className={INPUT} value={get('campaignId')} maxLength={80} placeholder="summer-offer-2026" onChange={e=>change('campaignId',e.target.value)}/><span className="block text-muted">Letters, numbers, hyphens or underscores. Change this for a new campaign; existing dismissals are remembered.</span></label>
   <label className="space-y-1 text-xs font-medium">Maximum displays per device<input className={INPUT} type="number" min={1} max={100} step={1} value={get('maxShows')||'1'} onChange={e=>change('maxShows',e.target.value)}/><span className="block text-muted">Applies if the app closes before the customer responds. Once Close or the action button is used, this campaign never appears again on that device. Use a new campaign ID to start again.</span></label>
   <label className="space-y-1 text-xs font-medium">Accessible poster title<input className={INPUT} value={get('title')} maxLength={120} onChange={e=>change('title',e.target.value)} placeholder="Gloceries special"/></label>
   <div className="space-y-2 md:col-span-2"><p className="text-xs font-medium">Promotional poster</p><ProductImageUpload imageUrl={get('imageUrl')||undefined} onChange={url=>change('imageUrl',url??'')} bucket="banners"/><p className="text-xs text-muted">Recommended: 900 × 1200 px. Keep essential artwork centred and the bottom 120 px clear for the button. The app adapts the poster to the device.</p></div>
   <label className="space-y-1 text-xs font-medium">Button text<input className={INPUT} value={get('buttonLabel')} maxLength={60} placeholder="Explore now" onChange={e=>change('buttonLabel',e.target.value)}/></label>
   <label className="space-y-1 text-xs font-medium">Button destination<input className={INPUT} type="url" value={get('buttonUrl')} placeholder="https://… (optional)" onChange={e=>change('buttonUrl',e.target.value)}/><span className="block text-muted">HTTPS link. Leave blank to close only. If opening fails, the promotion stays open for retry.</span></label>
  </div>
 </section>;
}

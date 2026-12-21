'use client';

import catalogue from '../../../../../packages/kitchen-catalogue/catalogue.json';
import { itemReadiness } from '../../../../../packages/kitchen-catalogue/readiness.cjs';
import type { Product } from '@/lib/types';

// Recompute from the freshly loaded Admin inventory after every edit. Nothing
// gets published by opening this panel; missing prices are never replaced by ₹1.
export function RequestedCataloguePanel({ products, onEdit, query = '' }: { products: Product[]; onEdit:(product:Product)=>void; query?:string }) {
  const sections=catalogue.sections.map(section=>({...section,rows:section.items.map(item=>({item,...itemReadiness(item,products)}))}));
  const pending=sections.flatMap(section=>section.rows).filter(row=>!row.ready).length;
  return <details className="card p-4">
    <summary className="cursor-pointer text-sm font-semibold text-ink">Requested catalogue · 102 items · {pending} need attention</summary>
    <p className="mt-2 text-xs text-muted">Only exact product matches are shown. Ready means the supplied price, pack and image can be reviewed for publication; it does not confirm stock or that a change is live. Missing products remain on this checklist until added.</p>
    <div className="mt-4 flex flex-col gap-4">
      {sections.filter(section=>section.rows.some(row=>row.item.name.toLowerCase().includes(query.trim().toLowerCase()))).map(section=><section key={section.id}>
        <h2 className="mb-2 text-sm font-semibold text-ink">{section.department} › {section.title}</h2>
        <div className="overflow-x-auto rounded-xl border border-border"><table className="w-full text-left text-xs">
          <thead className="bg-canvas text-muted"><tr><th className="p-3">Product</th><th className="p-3">Requested pack / price</th><th className="p-3">Status</th><th className="p-3">Existing item</th></tr></thead>
          <tbody>{section.rows.filter(row=>row.item.name.toLowerCase().includes(query.trim().toLowerCase())).map(row=><tr key={row.item.code} className="border-t border-border">
            <td className="p-3 font-medium text-ink">{row.item.name}</td>
            <td className="p-3">{row.item.unit ?? 'Pack pending'} · {row.item.price == null ? 'Price pending' : `₹${row.item.price}`}</td>
            <td className="p-3"><span className={row.ready ? 'text-success' : 'text-amber-700'}>{row.ready ? 'Ready for review' : row.reasons.join(' · ')}</span></td>
            <td className="p-3">{row.matches.map(product=><button key={product.id} type="button" onClick={()=>onEdit(product)} className="mr-2 text-brand underline">Edit {product.name}</button>)}{!row.matches.length && <span className="text-muted">Add product with its image and confirmed details</span>}</td>
          </tr>)}</tbody>
        </table></div>
      </section>)}
    </div>
  </details>;
}

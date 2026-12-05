'use client';

import { FestivalPreviewImage } from './FestivalPreviewImage';

// A labelled layout preview: same tab order, banner and three category cards
// as the existing customer festival page. No fabricated products or prices.
export function FestivalPreview({ title, logo, banner, background, header, categories, enabled }: {
  title: string; logo: string; banner: string; background: string; header: string;
  categories: { id: string; title: string }[]; enabled: boolean;
}) {
  return <section className="card p-5" aria-label="Festival layout preview">
    <h2 className="text-sm font-semibold text-ink">Customer preview</h2>
    <p className="mb-4 mt-1 text-xs text-muted">The existing festival design, immediately after All. {enabled ? 'Save to show your changes.' : 'Hidden until you enable the festival tab.'}</p>
    <div className="mx-auto max-w-md overflow-hidden rounded-3xl border border-border" style={{ backgroundColor: background }}>
      <div className="flex items-end gap-2 px-3 pt-4" style={{ backgroundColor: header }}>
        <div className="flex-1 rounded-t-2xl bg-white/60 px-2 py-3 text-center text-sm font-semibold text-ink">All</div>
        <div className="flex flex-1 flex-col items-center gap-1 rounded-t-2xl bg-white px-2 py-3 text-sm font-semibold text-ink">
          {logo ? <FestivalPreviewImage uri={logo} className="h-10 w-10 object-contain" /> : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-canvas text-[10px] font-normal text-muted">Logo</span>}
          {title || 'Festival'}
        </div>
        <div className="flex-1 rounded-t-2xl bg-white/60 px-2 py-3 text-center text-sm font-semibold text-ink">Grocery</div>
      </div>
      <div>
        {banner ? <FestivalPreviewImage uri={banner} className="w-full object-contain" /> : <div className="flex aspect-[2116/743] items-center justify-center border border-dashed border-border bg-white/70 text-xs text-muted">Your festival banner</div>}
        <div className="mt-4 grid grid-cols-3 gap-2 px-4">{categories.slice(0, 3).map((category, index) => <div key={category.id} className="min-h-24 rounded-2xl p-3 text-xs font-semibold text-[#3A2A22]" style={{ backgroundColor: ['#E8CFA9', '#D7DEC8', '#E6C9CC'][index] }}>{category.title}</div>)}</div>
        <p className="mt-4 px-4 pb-4 text-xs text-muted">Your published festival product sections appear here.</p>
      </div>
    </div>
  </section>;
}

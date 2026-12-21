import { readFile, writeFile } from 'node:fs/promises';
import { matchCandidates } from './match.mjs';
const audit = JSON.parse(await readFile('/private/tmp/fresh-catalogue-audit.json'));
const manifest = JSON.parse(await readFile(new URL('../../packages/fresh-catalogue/catalogue.json', import.meta.url)));
const pinned = new Set(audit.content.content.sections.flatMap(s => s.selection.productIds));
const rows = [...manifest.groups.flatMap(group => group.items.map(item => ({ ...item, sectionId: group.id, placement: group.placement }))), { ...manifest.fruitMove, sectionId: 'exotic-fruits', placement: 'fruits' }].map(item => {
 const candidates = matchCandidates(item, audit.products).sort((a,b) => {
   const exactA = a.name.toLowerCase().startsWith(item.name.split('(')[0].trim().toLowerCase());
   const exactB = b.name.toLowerCase().startsWith(item.name.split('(')[0].trim().toLowerCase());
   return Number(exactB) - Number(exactA) || Number(pinned.has(b.id)) - Number(pinned.has(a.id)) || Number(b.stores?.name === 'Prakash vegetable shop') - Number(a.stores?.name === 'Prakash vegetable shop');
 });
 return { ...item, productId: candidates[0]?.id, candidates: candidates.map(p => ({ id: p.id, name: p.name, store: p.stores?.name, hasImage: !!p.image_url })), existingVariants: candidates[0]?.product_variants };
});
await writeFile('/private/tmp/fresh-catalogue-plan.json', JSON.stringify({ rows },null,2), { mode: 0o600 });
console.log(JSON.stringify({ matched: rows.filter(r=>r.productId).length, missing: rows.filter(r=>!r.productId).map(r=>r.name), multiple: rows.filter(r=>r.candidates.length>1).map(r=>({name:r.name,chosen:r.productId,candidates:r.candidates})), variants: rows.filter(r=>r.productId).map(r=>({name:r.name,price:r.price,unit:r.unit,variants:r.existingVariants})) }));

import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {expandedPlacement}=require('../../packages/kitchen-catalogue/cleanup-placement.cjs');
const audit=JSON.parse(await readFile('/private/tmp/catalogue-cleanup-audit.json'));
const taxonomy=JSON.parse(await readFile(new URL('../../packages/kitchen-catalogue/taxonomy.json',import.meta.url)));
const categories=new Set(taxonomy.departments.flatMap(d=>d.categories.map(c=>c.name)));
const duplicates=[['2a270fc9','39e5985b'],['995d5c06','995fcab2'],['2e61d0b3','16165756'],['c54753c6','c3339ff7'],['bc372e40','0e4d10b6']].map(([source,target])=>{
 const from=audit.products.find(p=>p.id.startsWith(source)),to=audit.products.find(p=>p.id.startsWith(target));
 if(!from||!to)throw Error('Duplicate pair requires review');
 return {source:from.id,target:to.id,name:from.name,crossStore:from.store_id!==to.store_id};
});
const tests=audit.products.filter(p=>['brinjal1','test demo','test test'].includes(p.name)).map(p=>p.id);
const rows=[];
for(const p of audit.products){
 let place=expandedPlacement(p);
 if(!place&&categories.has(p.category))place={category:p.category,chip:audit.sub_categories.find(s=>s.id===p.sub_category_id)?.name??p.category};
 if(!place&&!tests.includes(p.id))continue;
 place??={category:p.category,chip:null};
 const reasons=[];
 if(duplicates.some(d=>d.source===p.id))reasons.push('Duplicate consolidated into canonical listing');
 if(tests.includes(p.id))reasons.push('Test item');
 if(Number(p.price)<=1)reasons.push('Real price required');
 if(place.chip==='Fruits')reasons.push('Fruit launch and pack/price review pending');
 if(/Nati Kori Chicken Meat -/.test(p.name))reasons.push('Confirm named cut or size');
 if(/Disco \/|Bon Distilled White Vinegar/.test(p.name))reasons.push('Confirm pack size');
 if(/vinegar/i.test(p.name)&&/\bg\b/i.test(p.unit))reasons.push('Confirm liquid pack volume');
 if(/Pure Onion Seed Oil/.test(p.name))reasons.push('Confirm edible cooking oil');
 if(!p.image_url?.trim())reasons.push('Image pending');
 if(p.name==='Coconut')place.chip='Daily Essentials';
 if(p.name==='Pista Unsalted'||p.name==='Kokum')place={category:'Cooking Essentials',chip:'Cooking Essentials'};
 if(p.name==='Elakki (Cardamom)')place.chip='Whole Spices';
 if(p.category==='Breakfast & Spreads'&&/noodles|pasta|pazzta/i.test(p.name))place.chip='Noodles & Instant';
 rows.push({id:p.id,name:p.name,fromCategory:p.category,fromSubcategory:p.sub_category_id,...place,reasons,selected:!reasons.some(r=>r!=='Image pending'),pending:reasons.length>0&&!duplicates.some(d=>d.source===p.id)&&!tests.includes(p.id)});
}
const plan={createdAt:new Date().toISOString(),rows,duplicates,tests};
await writeFile('/private/tmp/catalogue-cleanup-plan.json',JSON.stringify(plan,null,2),{mode:0o600});
console.log(JSON.stringify({assigned:rows.length,legacyMoved:rows.filter(r=>r.fromCategory!==r.category).length,pending:rows.filter(r=>r.pending).length,duplicates:duplicates.length,testItems:tests.length,visibleReady:rows.filter(r=>r.selected&&!r.pending).length,review:rows.filter(r=>r.reasons.some(s=>s!=='Image pending')).map(r=>({name:r.name,reasons:r.reasons}))}));

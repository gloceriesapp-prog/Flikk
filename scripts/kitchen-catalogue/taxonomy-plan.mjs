// Pure review plan. Never writes to the database.
import {readFile,writeFile} from 'node:fs/promises';
const audit=JSON.parse(await readFile('/private/tmp/kitchen-taxonomy-audit.json'));
const taxonomy=JSON.parse(await readFile(new URL('../../packages/kitchen-catalogue/taxonomy.json',import.meta.url)));
const journal=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-apply-journal.json'));
const requested=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-plan.json'));
const active=new Set([...journal.products.map(p=>p.id),...(journal.preservedProductIds??[])]);
const bySub=new Map(audit.subcategories.map(s=>[s.id,s.name]));
function placement(p){
 const n=p.name.toLowerCase(), old=bySub.get(p.sub_category_id)??'';
 if(/\beggs?\b/.test(n)&&['Non Veg','Dairy & Eggs','Eggs'].includes(p.category))return ['Dairy & Eggs','Eggs'];
 if(p.category==='Fresh Fruits')return ['Fruits & Vegetables',null,'Fruits launch pending'];
 if(['Fresh Vegetables','Village Fresh','Herbs & Greens','Local & Seasonal'].includes(p.category)){
  if(/\btest\b/.test(n))return [null,null,'Test listing: review before publication'];
  if(/leaf|leaves|palak|spinach|methi|basale|amaranth|spring onion|dill|patra|betel|curry leaves/.test(n))return ['Fruits & Vegetables',/coriander|mint/.test(n)?'Daily Essentials':'Leafy Greens'];
  if(/gourd|cucumber|pumpkin/.test(n))return ['Fruits & Vegetables','Gourds'];
  if(old==='Daily Essentials')return ['Fruits & Vegetables','Daily Essentials'];
  if(['Village Roots','From the Tree','Roots, Salad & More'].includes(old)||/yam|gadde|jackfruit|banana stem|turmeric|kokum|bamboo/.test(n))return ['Fruits & Vegetables','Roots & Salad'];
  return ['Fruits & Vegetables','Everyday Vegetables'];
 }
 if(p.quick_tab_key==='meat'||['Non Veg','Fish','Meat','Seafood'].includes(p.category)){
  if(/\btest\b/.test(n))return [null,null,'Test listing: review before publication'];
  if(/nati kori|country chicken/.test(n))return ['Meat, Poultry & Seafood','Nati Kori'];
  if(/chicken/.test(n))return ['Meat, Poultry & Seafood','Chicken'];
  if(/prawn|shrimp|crab/.test(n))return ['Meat, Poultry & Seafood','Prawns & Crab'];
  if(/idli|rotti|dosa|semige|appam/.test(n))return ['Breakfast & Spreads',null,'Existing breakfast food currently filed under Non Veg'];
  return ['Meat, Poultry & Seafood','Fish'];
 }
 const entry=journal.products.find(r=>r.id===p.id);
 const item=entry&&requested.rows.find(r=>r.code===entry.codes[0]);
 const category=item?.section??p.category;
 switch(category){
  case 'Rice, Atta & Flours':return [category,/ragi|flour|maida|besan/.test(n)?'Flours':/atta/.test(n)?'Atta':'Rice'];
  case 'Oil & Ghee':return [category,/ghee/.test(n)?'Ghee':/coconut/.test(n)?'Coconut Oil':'Cooking Oil'];
  case 'Masalas & Spices':return [category,/sambar|rasam|bisibele|bisi.*bele/.test(n)?'Ready Masalas':/whole|jeera|mustard|methi|byadagi/.test(n)?'Whole Spices':'Powders'];
  case 'Dairy & Eggs':return [category,/egg/.test(n)?'Eggs':/curd|yogurt/.test(n)?'Curd':/butter|paneer/.test(n)?'Butter & Paneer':'Milk'];
  case 'Pickles & Papad':return [category,/papad|happala/.test(n)?'Papad':'Pickles'];
  case 'Tea, Coffee & Health Drinks':return [category,/boost|horlicks/.test(n)?'Health Drinks':/coffee|bru|cothas/.test(n)?'Coffee':'Tea'];
  default:return [category,null];
 }
}
const rows=audit.products.filter(p=>active.has(p.id)).map(p=>{
 const [category,chip,note]=placement(p);
 return {productId:p.id,name:p.name,fromCategory:p.category,fromSubcategoryId:p.sub_category_id,category,chip,note:note??null,published:!!p.customer_visible&&p.approval_status==='approved',future:note==='Fruits launch pending'};
});
const categories=taxonomy.departments.flatMap(department=>department.categories.map(c=>{
 const products=rows.filter(r=>r.category===c.name&&!r.future);
 const live=products.filter(p=>p.published);
 const chips=c.chips.map(name=>({name,products:products.filter(r=>r.chip===name).length,publishedItems:live.filter(r=>r.chip===name).length,show:live.length>=8&&live.filter(r=>r.chip===name).length>=3}));
 const rate=audit.rates.find(r=>r.category===c.name)?.commission_rate??audit.rates.find(r=>r.category===c.legacyRate)?.commission_rate??audit.platform.commission_rate;
 return {department:department.name,name:c.name,commissionRate:Number(rate),legacyRate:c.legacyRate,products:products.length,publishedItems:live.length,chips};
}));
const plan={auditedAt:audit.auditedAt,departments:taxonomy.departments.map(d=>d.name),categories,rows,
 generalIds:audit.subcategories.filter(s=>s.name.trim().toLowerCase()==='general').map(s=>s.id),
 archiveCategories:audit.categories.filter(c=>!categories.some(next=>next.name===c.name)).map(c=>({id:c.id,name:c.name})),
 needsReview:rows.filter(r=>r.note),databaseChanged:false};
await writeFile('/private/tmp/kitchen-taxonomy-plan.json',JSON.stringify(plan,null,2),{mode:0o600});
console.log(JSON.stringify({departments:plan.departments,categories:categories.length,proposedChipLabels:categories.reduce((n,c)=>n+c.chips.length,0),currentlyEligibleChips:categories.flatMap(c=>c.chips.filter(chip=>chip.show).map(chip=>c.name+' › '+chip.name)),generalToRemove:plan.generalIds.length,archiveCategories:plan.archiveCategories.length,needsReview:plan.needsReview.map(r=>({name:r.name,proposedCategory:r.category,note:r.note})),rates:categories.map(c=>({category:c.name,percent:c.commissionRate*100})),plan:'/private/tmp/kitchen-taxonomy-plan.json',databaseChanged:false}));

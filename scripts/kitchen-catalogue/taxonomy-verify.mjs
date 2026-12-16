import {readFile,writeFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');const {eligibleFilterChips}=require('../../packages/category-navigation/chips.cjs');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+').');return r.data;};
const {plan,state}=JSON.parse(await readFile('/private/tmp/kitchen-taxonomy-published.json'));
const backup=JSON.parse(await readFile(state.backup));
const departments=check(await db.from('category_sections').select('id,name,categories!inner(id)').eq('categories.is_active',true),'Read active departments');
const categories=check(await db.from('categories').select('id,name,section_id').eq('is_active',true),'Read active categories');
const subs=check(await db.from('sub_categories').select('id,name,category_id,is_active'),'Read filter groups');
const rates=check(await db.from('category_commission_rates').select('category,commission_rate'),'Read commission names');
const products=check(await db.from('products').select('id,name,unit,price,original_price,stock_quantity,stock_tracking_enabled,image_url,category,sub_category_id,quick_tab_key,customer_visible,approval_status,product_variants(id,unit_type,quantity,price,stock_quantity,platform_markup)').order('id'),'Read products');
if(departments.length!==3||categories.length!==15||categories.some(c=>!plan.categories.some(w=>w.name===c.name)))throw Error('Unexpected active taxonomy.');
if(subs.some(s=>s.name.trim().toLowerCase()==='general'))throw Error('General subcategories remain.');
for(const c of plan.categories)if(Number(rates.find(r=>r.category===c.name)?.commission_rate)!==c.commissionRate)throw Error('Commission mismatch: '+c.name);
const snapshot=p=>JSON.stringify([p.id,p.name,p.unit,p.price,p.original_price,p.stock_quantity,p.stock_tracking_enabled,p.image_url,[...p.product_variants].sort((a,b)=>a.id.localeCompare(b.id))]);
if(products.length!==backup.products.length||products.some(p=>snapshot(p)!==snapshot(backup.products.find(old=>old.id===p.id))))throw Error('Product values changed.');
const selected=new Set(plan.rows.filter(r=>r.category&&!r.future).map(r=>r.productId));
if(products.some(p=>p.customer_visible&&!selected.has(p.id)))throw Error('Unexpected published item.');
const stores=[...new Set(products.map(p=>p.store_id??backup.products.find(b=>b.id===p.id)?.store_id).filter(Boolean))];
// Store IDs are absent from the preservation projection; use the audited list.
const storeIds=[...new Set(backup.audit.products.map(p=>p.store_id))];
const results=await Promise.allSettled(categories.map(async category=>{
 const rows=check(await db.from('sub_categories').select('id,name,image_url,sort_order,categories!inner(name,is_active),products!inner(count)')
  .eq('category_id',category.id).eq('is_active',true).eq('categories.is_active',true)
  .eq('products.approval_status','approved').eq('products.customer_visible',true).eq('products.preorder_enabled',false).is('products.quick_tab_key',null)
  .in('products.store_id',storeIds).not('products.image_url','is',null).neq('products.image_url','').order('sort_order').order('name').limit(101),'Count chips');
 const chips=eligibleFilterChips(rows,category.name);
 if(chips.some(c=>c.item_count<3||!plan.categories.find(c=>c.name===category.name).chips.some(n=>n.name===c.name)))throw Error('Unexpected chip.');
 return {category:category.name,publishedProducts:rows.reduce((n,r)=>n+Number(r.products?.[0]?.count??0),0),chips:chips.map(c=>({name:c.name,count:c.item_count}))};
}));
for(const result of results)if(result.status==='rejected')throw result.reason;
const chips=results.map(result=>result.value);
await writeFile('/private/tmp/kitchen-taxonomy-verification.json',JSON.stringify({departments,categories,chips,visibleProducts:products.filter(p=>p.customer_visible).length},null,2),{mode:0o600});
console.log(JSON.stringify({mainCategories:departments.map(d=>d.name),categories:categories.length,GeneralRemaining:0,visibleProducts:products.filter(p=>p.customer_visible).length,eligibleChips:chips.reduce((n,c)=>n+c.chips.length,0),chipSummary:chips.filter(c=>c.chips.length),productPricesImagesPacksStock:'unchanged; verified',commissionNames:'15 exact matches; approved rates verified'}));

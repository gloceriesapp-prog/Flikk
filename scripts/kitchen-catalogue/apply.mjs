import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const {samePack}=require('../../packages/kitchen-catalogue/readiness.cjs');
const {preserveExistingFreshProduct}=require('../../packages/kitchen-catalogue/preservation.cjs');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(!url||new URL(url).hostname!=='xzaldrqsrvwmxntgrvgc.supabase.co')throw Error('Mumbai project verification failed.');
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+(r.error.code??'database')+').');return r.data;};
const manifest=JSON.parse(await readFile(new URL('../../packages/kitchen-catalogue/catalogue.json',import.meta.url)));
const audit=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-audit.json'));
const plan=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-plan.json'));
if(plan.auditedAt!==audit.auditedAt||Date.now()-Date.parse(audit.auditedAt)>60*60*1000)throw Error('Refresh audit and plan before applying.');
const applying=process.argv.includes('--apply');
// Publication capability is checked before any prices/categories are changed.
check(await db.from('products').select('id,customer_visible').limit(0),'Visibility schema preflight');
const current=check(await db.from('products').select('id,name,unit,price,image_url,quick_tab_key,category,sub_category_id,approval_status,product_variants(id,unit_type,quantity,price,original_price,is_default,stock_quantity,platform_markup)').order('id'),'Catalogue preflight');
const fields=p=>JSON.stringify([p.name,p.unit,p.price,p.image_url,p.quick_tab_key,p.category,p.sub_category_id,p.approval_status,[...p.product_variants].sort((a,b)=>a.id.localeCompare(b.id))]);
for(const row of plan.rows.filter(r=>r.productId)){
 const before=audit.products.find(p=>p.id===row.productId),now=current.find(p=>p.id===row.productId);
 if(!before||!now||fields(before)!==fields(now))throw Error('Product changed since audit: '+row.name);
}
console.log(JSON.stringify({mode:applying?'apply':'dry-run',existingRows:plan.rows.filter(r=>r.action==='update').length,imagePendingDrafts:plan.rows.filter(r=>r.action==='draft').length,detailsPending:plan.rows.filter(r=>r.action==='pending').length,stock:'preserve existing; new packs zero',departments:3,sections:13}));
if(!applying)process.exit(0);
const stamp=Date.now(),backup='/private/tmp/kitchen-catalogue-backup-'+stamp+'.json';
await writeFile(backup,JSON.stringify(audit,null,2),{mode:0o600});
const journal={backup,createdSections:[],createdCategories:[],createdSubcategories:[],createdItems:[],products:[],scopeEnabled:false};
const save=()=>writeFile('/private/tmp/kitchen-catalogue-apply-journal.json',JSON.stringify(journal,null,2),{mode:0o600});
await save();
const store=audit.stores.find(s=>s.name==='Ammanna Enterprises');
if(!store)throw Error('Existing grocery store is missing; no merchant is invented.');
const departments=check(await db.from('category_sections').select('id,name,sort_order'),'Read departments');
const categoryBySection=new Map();
for(const [index,section] of manifest.sections.entries()){
 let department=departments.find(d=>d.name.toLowerCase()===section.department.toLowerCase());
 if(!department){department=check(await db.from('category_sections').insert({name:section.department,sort_order:departments.length,show_on_home:true}).select('id,name,sort_order').single(),'Create department');departments.push(department);journal.createdSections.push(department.id);await save();}
 let category=audit.categories.find(c=>c.name.toLowerCase()===section.title.toLowerCase());
 const image=plan.rows.find(r=>r.sectionId===section.id&&r.imageUrl)?.imageUrl??null;
 if(!category){category=check(await db.from('categories').insert({name:section.title,section_id:department.id,image_url:image,sort_order:index,show_on_home:true}).select('id,name,section_id').single(),'Create category');category.sub_categories=[];journal.createdCategories.push(category.id);await save();}
 let sub=category.sub_categories?.find(s=>s.name.toLowerCase()===section.title.toLowerCase());
 if(!sub){sub=check(await db.from('sub_categories').insert({category_id:category.id,name:section.title,image_url:image,sort_order:0}).select('id,name').single(),'Create subcategory');journal.createdSubcategories.push(sub.id);await save();}
 categoryBySection.set(section.id,{category,sub});
 // Every requested item exists in the Admin pending-items catalogue, even if
 // a price or pack is not known well enough to create a valid product yet.
 for(const row of plan.rows.filter(r=>r.sectionId===section.id)){
  const name=row.name+(row.unit?' '+row.unit:'');
  const existing=check(await db.from('catalogue_items').select('id').eq('sub_category_id',sub.id).eq('name',name).maybeSingle(),'Find requested item');
  const item=existing??check(await db.from('catalogue_items').insert({name,sub_category_id:sub.id}).select('id').single(),'Create requested item');
  row.catalogueItemId=item.id;
  if(!existing){journal.createdItems.push(item.id);await save();}
 }
}
const groups=new Map();
for(const row of plan.rows.filter(r=>r.action!=='pending')){
 const key=row.productId??row.code;
 groups.set(key,[...(groups.get(key)??[]),row]);
}
for(const rows of groups.values()){
 const first=rows[0],product=audit.products.find(p=>p.id===first.productId);
 const {category,sub}=categoryBySection.get(first.sectionId);
 const keepOriginalPlacement=product&&preserveExistingFreshProduct(product);
 const variants=(product?.product_variants??[]).map(v=>({id:v.id,unit_type:v.unit_type,quantity:Number(v.quantity),price:Number(v.price),original_price:v.original_price,stock_quantity:v.stock_quantity}));
 for(const row of rows){
  let pack=variants.find(v=>samePack(row.unit,`${v.quantity} ${v.unit_type}`));
  // Correct the one legacy placeholder pack in place, preserving its stock.
  if(!pack && rows.length===1 && variants.length===1)pack=variants[0];
  if(!pack){pack={unit_type:row.unitType,quantity:row.quantity,price:row.price,original_price:null,stock_quantity:0};variants.push(pack);}
  const unchangedSize=samePack(row.unit,`${pack.quantity} ${pack.unit_type}`);
  pack.unit_type=row.unitType;pack.quantity=row.quantity;pack.price=row.price;
  if(!unchangedSize||Number(pack.original_price??0)<row.price)pack.original_price=null;
 }
 const primary=variants.find(v=>samePack(first.unit,`${v.quantity} ${v.unit_type}`));
 const ordered=[primary,...variants.filter(v=>v!==primary)];
 if(product?.quick_tab_key&&!keepOriginalPlacement)check(await db.from('products').update({quick_tab_key:null}).eq('id',product.id),'Move selected product into catalogue');
 const id=check(await db.rpc('save_catalogue_product',{p_product:product?.id??null,p_store:null,
  p_fields:{store_id:product?.store_id??store.id,name:product?.name??first.name,unit:first.unit,price:first.price,original_price:primary.original_price,
   category:keepOriginalPlacement?product.category:category.name,sub_category_id:keepOriginalPlacement?product.sub_category_id:sub.id,image_url:product?.image_url??null,approval_status:product?.approval_status??'pending',
   ...(product?{}:{stock_quantity:0,stock_tracking_enabled:true,stock_status:'out_of_stock',bg_color:'#F9FAFB'})},
  p_variants:ordered}),'Save '+first.name);
 if(!keepOriginalPlacement)check(await db.from('products').update({catalogue_item_id:first.catalogueItemId}).eq('id',id),'Link requested item');
 // Exact requested selling prices, without a hidden platform markup.
 for(const row of rows)check(await db.from('product_variants').update({platform_markup:0}).eq('product_id',id).eq('unit_type',row.unitType).eq('quantity',row.quantity),'Save requested pack price');
 for(const row of rows)row.savedProductId=id;
 journal.products.push({id,codes:rows.map(r=>r.code),created:!product,sectionId:first.sectionId});await save();
 console.log(first.code+': '+(product?'updated':'image pending draft saved'));
}
journal.preservedProductIds=audit.products.filter(preserveExistingFreshProduct).map(p=>p.id);
const ids=[...new Set([...journal.products.map(p=>p.id),...journal.preservedProductIds])];
// A single transactional scope switch hides all unlisted products and the
// redundant Butter listing. No products or variants are deleted.
const visible=check(await db.rpc('set_customer_catalogue_scope',{p_products:ids}),'Publish requested catalogue scope');
journal.scopeEnabled=true;journal.visible=visible;await save();
await writeFile('/private/tmp/kitchen-catalogue-published-plan.json',JSON.stringify({rows:plan.rows,ids,visible},null,2),{mode:0o600});
console.log(JSON.stringify({selectedProducts:ids.length,visibleProducts:visible,imagePendingDrafts:journal.products.filter(p=>p.created).length,detailsPending:plan.rows.filter(r=>r.action==='pending').length,backup,journal:'/private/tmp/kitchen-catalogue-apply-journal.json'}));

// Applies only the user-approved restructuring plan. Credentials are injected
// by the runtime wrapper; approval does not authorise new access permissions.
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const {namedChip}=require('../../packages/category-navigation/placement.cjs');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+').');return r.data;};
const plan=JSON.parse(await readFile('/private/tmp/kitchen-taxonomy-plan.json'));
const audit=JSON.parse(await readFile('/private/tmp/kitchen-taxonomy-audit.json'));
const journal=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-apply-journal.json'));
const applying=process.argv.includes('--apply');
const before=check(await db.from('products').select('id,name,unit,price,original_price,stock_quantity,stock_tracking_enabled,image_url,approval_status,category,sub_category_id,quick_tab_key,catalogue_item_id,customer_visible,product_variants(id,unit_type,quantity,price,stock_quantity,platform_markup)').order('id'),'Product preflight');
if(before.length!==audit.products.length)throw Error('Catalogue changed since taxonomy audit; refresh plan.');
for(const row of plan.rows){const current=before.find(p=>p.id===row.productId);if(!current||current.category!==row.fromCategory||current.sub_category_id!==row.fromSubcategoryId)throw Error('Placement changed since plan: '+row.name);}
const content=check(await db.from('home_content').select('*'),'Read Home category content');
const home=check(await db.from('home_sections').select('*'),'Read Home shelves');
const pins=check(await db.from('home_section_products').select('*'),'Read Home shelf products');
const requestedMaster=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-plan.json')).rows;
const catalogueItems=check(await db.from('catalogue_items').select('*'),'Read catalogue item assignments');
console.log(JSON.stringify({mode:applying?'apply':'dry-run',departments:3,categories:15,configuredChipNames:27,generalDelete:plan.generalIds.length,productsReassigned:plan.rows.filter(r=>r.category&&!r.future).length,fruitsHeld:plan.rows.filter(r=>r.future).length,pricesAndStock:'preserve'}));
if(!applying)process.exit(0);
const backup='/private/tmp/kitchen-taxonomy-backup-'+Date.now()+'.json';
await writeFile(backup,JSON.stringify({audit,products:before,content,home,pins,catalogueItems,journal},null,2),{mode:0o600});
const state={backup,departments:[],categories:[],subcategories:[],products:[],deletedGeneral:[],scopePublished:false};
const save=()=>writeFile('/private/tmp/kitchen-taxonomy-journal.json',JSON.stringify(state,null,2),{mode:0o600});await save();
const departmentMap=new Map();
for(const [index,name] of plan.departments.entries()){
 let department=audit.sections.find(s=>s.name===name);
 if(!department)department=check(await db.from('category_sections').insert({name,sort_order:index,show_on_home:true}).select('id,name').single(),'Create department');
 check(await db.from('category_sections').update({sort_order:index,show_on_home:true}).eq('id',department.id),'Order department');
 departmentMap.set(name,department);state.departments.push(department.id);await save();
}
const categoryMap=new Map(),subMap=new Map();
for(const [index,category] of plan.categories.entries()){
 let existing=audit.categories.find(c=>c.name===category.name);
 const representative=plan.rows.find(r=>r.category===category.name&&r.published&&!r.future);
 const image=before.find(p=>p.id===representative?.productId)?.image_url??null;
 if(!existing)existing=check(await db.from('categories').insert({name:category.name,section_id:departmentMap.get(category.department).id,image_url:image,sort_order:index,is_active:true,show_on_home:true}).select('id,name').single(),'Create exact category');
 else check(await db.from('categories').update({section_id:departmentMap.get(category.department).id,sort_order:index,is_active:true,show_on_home:true}).eq('id',existing.id),'File exact category');
 categoryMap.set(category.name,existing);state.categories.push(existing.id);
 // The existing schema files every product through a subcategory FK. For a
 // one-list category, its same-name storage assignment is not a shopper chip.
 const names=category.chips.length?category.chips.map(c=>c.name):[category.name];
 for(const [order,name] of names.entries()){
  let sub=audit.subcategories.find(s=>s.category_id===existing.id&&s.name===name);
  const sample=plan.rows.find(r=>r.category===category.name&&r.chip===name&&r.published);
  const subImage=before.find(p=>p.id===sample?.productId)?.image_url??image;
  if(!sub)sub=check(await db.from('sub_categories').insert({category_id:existing.id,name,image_url:subImage,sort_order:order,is_active:true}).select('id,name').single(),'Create named group');
  else check(await db.from('sub_categories').update({is_active:true,sort_order:order}).eq('id',sub.id),'Enable named group');
  subMap.set(category.name+'::'+name,sub);state.subcategories.push(sub.id);
 }
 await save();
}
const oldToNewSub=new Map();
for(const row of plan.rows.filter(r=>r.category&&!r.future)){
 const category=categoryMap.get(row.category),sub=subMap.get(row.category+'::'+(row.chip??row.category));
 if(!sub)throw Error('No planned assignment for '+row.name);
 check(await db.from('products').update({quick_tab_key:null,sub_category_id:sub.id,category:category.name}).eq('id',row.productId),'File '+row.name);
 row.savedSubcategoryId=sub.id;state.products.push(row.productId);
 if(row.fromSubcategoryId)oldToNewSub.set(row.fromSubcategoryId,[...new Set([...(oldToNewSub.get(row.fromSubcategoryId)??[]),sub.id])]);
 if(state.products.length%15===0)await save();
}
await save();
// Pending master items receive the new assignment too, including items whose
// price/pack is still not known well enough to create a product record.
for(const item of catalogueItems){
 const requested=requestedMaster.find(row=>item.name===row.name+(row.unit?' '+row.unit:''));
 if(requested){
  const name=namedChip(requested.section,requested.name)??requested.section;
  const target=subMap.get(requested.section+'::'+name);
  if(target){check(await db.from('catalogue_items').update({sub_category_id:target.id}).eq('id',item.id),'File requested pending item');continue;}
 }
 const matching=plan.rows.find(r=>before.find(p=>p.id===r.productId)?.catalogue_item_id===item.id&&r.savedSubcategoryId);
 if(matching)check(await db.from('catalogue_items').update({sub_category_id:matching.savedSubcategoryId}).eq('id',item.id),'Move master item');
 else if(oldToNewSub.has(item.sub_category_id)&&oldToNewSub.get(item.sub_category_id).length===1)check(await db.from('catalogue_items').update({sub_category_id:oldToNewSub.get(item.sub_category_id)[0]}).eq('id',item.id),'Move pending master item');
}
const activeCategoryIds=state.categories;
const archived=audit.categories.filter(c=>!activeCategoryIds.includes(c.id)).map(c=>c.id);
if(archived.length)check(await db.from('categories').update({is_active:false,show_on_home:false}).in('id',archived),'Archive unused categories');
const archivedSections=audit.sections.filter(s=>!state.departments.includes(s.id)).map(s=>s.id);
if(archivedSections.length)check(await db.from('category_sections').update({show_on_home:false}).in('id',archivedSections),'Archive old department headings');
const inactiveSub=audit.subcategories.filter(s=>!state.subcategories.includes(s.id)).map(s=>s.id);
if(inactiveSub.length)check(await db.from('sub_categories').update({is_active:false}).in('id',inactiveSub),'Archive unused filter groups');
// Remove only the approved General records, after detaching remaining legacy
// product/master references. No product or order is deleted.
for(const id of plan.generalIds){
 check(await db.from('products').update({sub_category_id:null}).eq('sub_category_id',id),'Detach legacy General products');
 check(await db.from('catalogue_items').update({sub_category_id:null}).eq('sub_category_id',id),'Detach legacy General items');
 check(await db.from('sub_categories').delete().eq('id',id),'Delete approved General group');
 state.deletedGeneral.push(id);await save();
}
check(await db.from('category_commission_rates').upsert(plan.categories.map(c=>({category:c.name,commission_rate:c.commissionRate,updated_at:new Date().toISOString()})),{onConflict:'category'}),'Save approved exact-name commission rates');
// Retarget saved product selections that referenced old subcategory IDs.
function remap(value){
 if(Array.isArray(value))return value.map(remap);
 if(!value||typeof value!=='object')return value;
 return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,key==='categoryIds'&&Array.isArray(v)?[...new Set(v.flatMap(id=>oldToNewSub.get(id)??[id]))]:remap(v)]));
}
for(const record of content){
 const next=remap(record.content);
 // Fruits have no launched filter yet; retain the section configuration.
 if(record.tab_key==='fresh')for(const section of next.sections??[])if(section.freshPlacement==='fruits')section.enabled=false;
 if(JSON.stringify(next)!==JSON.stringify(record.content)){
  const result=check(await db.from('home_content').update({content:next}).eq('tab_key',record.tab_key).eq('revision',record.revision).select('revision').maybeSingle(),'Update saved category selections');
  if(!result)throw Error('Home content changed in another editor; review '+record.tab_key);
 }
}
for(const section of home){
 let wanted=null;
 if(/today.?s catch|fresh chicken/i.test(section.title??''))wanted=plan.rows.filter(r=>r.category==='Meat, Poultry & Seafood'&&(/fresh chicken/i.test(section.title)?['Chicken','Nati Kori'].includes(r.chip):['Fish','Prawns & Crab'].includes(r.chip)));
 else if(/leafy greens/i.test(section.title??''))wanted=plan.rows.filter(r=>r.category==='Fruits & Vegetables'&&r.chip==='Leafy Greens');
 else if(/cooling gourds/i.test(section.title??''))wanted=plan.rows.filter(r=>r.category==='Fruits & Vegetables'&&r.chip==='Gourds');
 if(wanted&&section.is_custom){
  check(await db.from('home_sections').update({source_category_id:null}).eq('key',section.key),'Retarget Fresh shelf');
  check(await db.rpc('admin_set_home_section_products',{p_key:section.key,p_product_ids:wanted.filter(r=>r.published).slice(0,30).map(r=>r.productId)}),'Restore real Fresh shelf picks');
 }
}
const selected=plan.rows.filter(r=>r.category&&!r.future).map(r=>r.productId);
state.visible=check(await db.rpc('set_customer_catalogue_scope',{p_products:selected}),'Publish approved category structure');state.scopePublished=true;await save();
journal.preservedProductIds=selected.filter(id=>!journal.products.some(p=>p.id===id));journal.visible=state.visible;journal.taxonomyBackup=backup;
await writeFile('/private/tmp/kitchen-catalogue-apply-journal.json',JSON.stringify(journal,null,2),{mode:0o600});
await writeFile('/private/tmp/kitchen-taxonomy-published.json',JSON.stringify({plan,state},null,2),{mode:0o600});
const after=check(await db.from('products').select('id,name,unit,price,original_price,stock_quantity,stock_tracking_enabled,image_url,product_variants(id,unit_type,quantity,price,stock_quantity,platform_markup)').order('id'),'Verify product preservation');
const snapshot=p=>JSON.stringify([p.id,p.name,p.unit,p.price,p.original_price,p.stock_quantity,p.stock_tracking_enabled,p.image_url,[...p.product_variants].sort((a,b)=>a.id.localeCompare(b.id))]);
if(after.length!==before.length||after.some(p=>snapshot(p)!==snapshot(before.find(old=>old.id===p.id))))throw Error('Product value preservation failed; review taxonomy backup.');
console.log(JSON.stringify({mainCategories:state.departments.length,categories:state.categories.length,configuredChips:27,internalAssignments:7,GeneralDeleted:state.deletedGeneral.length,visibleProducts:state.visible,archivedCategories:archived.length,pricesImagesPacksStock:'verified unchanged',backup}));

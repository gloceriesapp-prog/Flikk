// Data-only corrections from the user's reviewed attachment. No schema or
// permissions change; every product price, image and counted pack is retained.
import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+')');return r.data;};
const audit=JSON.parse(await readFile('/private/tmp/catalogue-cleanup-audit.json'));
const plan=JSON.parse(await readFile('/private/tmp/catalogue-cleanup-plan.json'));
const current=check(await db.from('products').select('id,category,sub_category_id,price,unit,approval_status,image_url'),'Preflight');
for(const row of plan.rows){const p=current.find(p=>p.id===row.id),before=audit.products.find(p=>p.id===row.id);if(!p||['category','sub_category_id','price','unit','approval_status','image_url'].some(k=>p[k]!==before[k]))throw Error('Catalogue changed since review: '+row.name);}
const backup='/private/tmp/catalogue-cleanup-backup-'+Date.now()+'.json';
await copyFile('/private/tmp/catalogue-cleanup-audit.json',backup);
const state={backup,deletedTests:[],retainedHistoricalTests:[],duplicates:plan.duplicates,selected:plan.rows.filter(r=>r.selected).map(r=>r.id),groups:[],pending:plan.rows.filter(r=>r.pending).map(r=>({id:r.id,name:r.name,reasons:r.reasons}))};
const save=()=>writeFile('/private/tmp/catalogue-cleanup-result.json',JSON.stringify(state,null,2),{mode:0o600});
await save();
// Hide unresolved prices/units and duplicate/test listings before reorganising.
check(await db.rpc('set_customer_catalogue_scope',{p_products:state.selected}),'Publish reviewed selection');
const subMap=new Map();
for(const row of plan.rows.filter(r=>!plan.tests.includes(r.id))){
 const key=row.category+'::'+row.chip;if(subMap.has(key))continue;
 const category=audit.categories.find(c=>c.name===row.category&&c.is_active);if(!category)throw Error('Active destination missing: '+row.category);
 let sub=audit.sub_categories.find(s=>s.category_id===category.id&&s.name===row.chip);
 if(!sub){const sample=plan.rows.find(r=>r.category===row.category&&r.chip===row.chip&&r.selected&&!r.pending);sub=check(await db.from('sub_categories').insert({category_id:category.id,name:row.chip,is_active:true,sort_order:99,image_url:audit.products.find(p=>p.id===sample?.id)?.image_url??null}).select('id').single(),'Create group');}
 else if(!sub.is_active)check(await db.from('sub_categories').update({is_active:true}).eq('id',sub.id),'Enable group');
 subMap.set(key,sub.id);
}
const updates=new Map();
for(const row of plan.rows){
 const rejected=plan.tests.includes(row.id)||plan.duplicates.some(d=>d.source===row.id);
 const patch=rejected?{approval_status:'rejected'}:{category:row.category,sub_category_id:subMap.get(row.category+'::'+row.chip),quick_tab_key:null,...(row.pending?{approval_status:'pending'}:{})};
 const key=JSON.stringify(patch);updates.set(key,[...(updates.get(key)??[]),row.id]);
}
for(const [json,ids] of updates){check(await db.from('products').update(JSON.parse(json)).in('id',ids),'Assign reviewed products');state.groups.push({patch:JSON.parse(json),count:ids.length});await save();}
// Master catalogue links follow their matched products; unrelated records stay.
for(const row of plan.rows.filter(r=>!plan.tests.includes(r.id))){
 const before=audit.products.find(p=>p.id===row.id);if(!before.catalogue_item_id)continue;
 const master=audit.catalogue_items.find(i=>i.id===before.catalogue_item_id);
 const sub=subMap.get(row.category+'::'+row.chip);
 if(master&&master.sub_category_id!==sub)check(await db.from('catalogue_items').update({sub_category_id:sub}).eq('id',master.id),'File master item');
}
// Hard-delete only test listings with no order/inventory/popularity history.
for(const id of plan.tests){
 let referenced=false;
 for(const table of ['order_items','inventory_reservations','product_popularity_daily']){
  const r=await db.from(table).select('product_id',{count:'exact',head:true}).eq('product_id',id);if(r.error)throw Error('Test history check failed');if(r.count)referenced=true;
 }
 if(referenced){state.retainedHistoricalTests.push(id);continue;}
 const packs=audit.product_variants.filter(v=>v.product_id===id);
 const removed=await db.from('product_variants').delete().eq('product_id',id);
 if(removed.error){if(removed.error.code==='23503'){state.retainedHistoricalTests.push(id);continue;}check(removed,'Remove test packs');}
 const deleted=await db.from('products').delete().eq('id',id);
 if(deleted.error){if(packs.length)check(await db.from('product_variants').upsert(packs),'Restore referenced test packs');if(deleted.error.code==='23503'){state.retainedHistoricalTests.push(id);continue;}check(deleted,'Remove test listing');}
 else state.deletedTests.push(id);
 await save();
}
const after=check(await db.from('products').select('*'),'Read back products');
const packs=check(await db.from('product_variants').select('*'),'Read back packs');
const stable=['name','unit','price','original_price','stock_quantity','stock_tracking_enabled','image_url','store_id'];
for(const p of after){const old=audit.products.find(x=>x.id===p.id);if(!old||stable.some(k=>old[k]!==p[k]))throw Error('Product value preservation failed');}
for(const p of packs){const old=audit.product_variants.find(x=>x.id===p.id);if(!old||Object.keys(old).filter(k=>k!=='updated_at').some(k=>JSON.stringify(old[k])!==JSON.stringify(p[k])))throw Error('Pack preservation failed');}
if(after.length!==audit.products.length-state.deletedTests.length||packs.length!==audit.product_variants.filter(v=>!state.deletedTests.includes(v.product_id)).length)throw Error('Unexpected record loss');
const published=after.filter(p=>p.customer_visible&&p.approval_status==='approved');
if(published.some(p=>Number(p.price)<=1||!state.selected.includes(p.id)))throw Error('Unreviewed product published');
state.published=published.length;state.legacyMoved=plan.rows.filter(r=>r.fromCategory!==r.category).length;state.verified=true;await save();
console.log(JSON.stringify({published:state.published,legacyMoved:state.legacyMoved,pending:state.pending.length,duplicatesConsolidated:state.duplicates.length,testItemsDeleted:state.deletedTests.length,historicalTestsHidden:state.retainedHistoricalTests.length,pricesImagesStock:'preserved and verified',backup}));

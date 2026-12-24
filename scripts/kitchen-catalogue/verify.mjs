import {createRequire} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {samePack}=require('../../packages/kitchen-catalogue/readiness.cjs');
const journal=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-apply-journal.json'));
if(process.argv.includes('--publish-scope')){
 const r=await db.rpc('set_customer_catalogue_scope',{p_products:[...new Set([...journal.products.map(p=>p.id),...(journal.preservedProductIds??[])])]});
 if(r.error){console.log(JSON.stringify({code:r.error.code,message:r.error.message,details:r.error.details}));process.exit(1);}
 journal.scopeEnabled=true;journal.visible=r.data;
 await writeFile('/private/tmp/kitchen-catalogue-apply-journal.json',JSON.stringify(journal,null,2),{mode:0o600});
 console.log(JSON.stringify({scopeEnabled:true,visible:r.data}));
}
const {data:products,error}=await db.from('products').select('id,name,unit,price,image_url,customer_visible,approval_status,category,sub_category_id,product_variants(id,unit_type,quantity,price,stock_quantity,platform_markup)').order('id');
if(error)throw Error('Verify catalogue failed ('+error.code+').');
const selected=new Set([...journal.products.map(p=>p.id),...(journal.preservedProductIds??[])]);
const leaked=products.filter(p=>p.customer_visible&&!selected.has(p.id));
console.log(JSON.stringify({total:products.length,selected:selected.size,visible:products.filter(p=>p.customer_visible).length,approvedVisible:products.filter(p=>p.customer_visible&&p.approval_status==='approved').length,selectedMissingImages:products.filter(p=>selected.has(p.id)&&!p.image_url).length,unselectedVisible:leaked.length}));
await writeFile('/private/tmp/kitchen-catalogue-verification.json',JSON.stringify({products},null,2),{mode:0o600});

const plan=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-plan.json'));
const audit=JSON.parse(await readFile(journal.backup));
const mismatches=[];
for(const entry of journal.products){
 const saved=products.find(p=>p.id===entry.id);
 const before=audit.products.find(p=>p.id===entry.id);
 for(const code of entry.codes){
  const requested=plan.rows.find(r=>r.code===code);
  const pack=saved?.product_variants.find(v=>samePack(requested.unit,`${v.quantity} ${v.unit_type}`));
  if(!pack||Number(pack.price)!==requested.price||Number(pack.platform_markup??0)!==0)mismatches.push(code+': pack/price');
 }
 for(const old of before?.product_variants??[]){
  const pack=saved?.product_variants.find(v=>v.id===old.id);
  if(!pack||pack.stock_quantity!==old.stock_quantity)mismatches.push(entry.id+': stock/identity');
 }
 if(entry.created&&saved?.product_variants.some(v=>v.stock_quantity!==0))mismatches.push(entry.id+': draft stock');
}
if(mismatches.length)throw Error('Verification mismatch: '+mismatches.join(', '));
if(journal.scopeEnabled&&leaked.length)throw Error('Unselected products are visible.');
console.log('Verified requested pack prices, existing pack IDs and stock, zero-stock drafts and publication scope.');
if(process.argv.includes('--finalize-layout')){
 const before=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-home-backup.json'));
 const productRails=new Set(['everyday-dairy','everyday-essentials','trending','most-bought','deals-for-you','todays-best-deals','price-drops','new-on-gloceries','preorders','festival-picks','seasonal']);
 const old=before.sections.filter(s=>s.enabled&&!journal.preservedSections?.includes(s.key)&&(s.is_custom||productRails.has(s.key))).map(s=>s.key);
 const result=await db.from('home_sections').update({enabled:false}).in('key',old);
 if(result.error)throw Error('Old shelf pause failed ('+result.error.code+').');
 console.log(JSON.stringify({pausedOriginalProductShelves:old.length,oldConfiguration:'preserved in Home backup',newShelves:13}));
}
const stores=[...new Set(audit.products.map(p=>p.store_id))];
for(const [term,expectEmpty] of [['Ajmir',true],['Amul',false]]){
 const result=await db.rpc('search_customer_product_matches',{p_stores:stores,p_query:term,p_after_score:null,p_after_id:null,p_limit:60});
 if(result.error)throw Error('Search verification failed ('+result.error.code+').');
 if(result.data.some(row=>!selected.has(row.id))||(expectEmpty&&result.data.length)||(!expectEmpty&&!result.data.length))throw Error('Unexpected search visibility for '+term);
 console.log(JSON.stringify({search:term,results:result.data.length,scope:'verified'}));
}
const previews=await db.rpc('home_section_preview_ids',{p_stores:stores});
if(previews.error||previews.data.some(row=>!selected.has(row.id)))throw Error('Home publication verification failed.');
console.log(JSON.stringify({homePreviewProducts:new Set(previews.data.map(row=>row.id)).size,unselectedPreviewProducts:0}));

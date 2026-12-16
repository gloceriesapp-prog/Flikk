import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const {preserveExistingFreshProduct}=require('../../packages/kitchen-catalogue/preservation.cjs');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+').');return r.data;};
const journal=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-apply-journal.json'));
const audit=JSON.parse(await readFile(journal.backup));
const home=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-home-backup.json'));
const preserved=audit.products.filter(preserveExistingFreshProduct);
const ids=preserved.map(p=>p.id);
const current=check(await db.from('products').select('id,name,category,sub_category_id,quick_tab_key,price,unit,product_variants(id,unit_type,quantity,price,stock_quantity)').in('id',ids),'Read Fresh/Non Veg products');
await writeFile('/private/tmp/kitchen-catalogue-fresh-restore-backup.json',JSON.stringify({products:current},null,2),{mode:0o600});
// The two existing Eggs listings were filed in Dairy & Eggs by the grocery
// import. Return them to their original Non Veg destination without changing
// their images, packs, selling prices or stock.
const filed=[];
for(const before of preserved){
 const now=current.find(p=>p.id===before.id);
 if(!now)throw Error('A preserved product is missing: '+before.name);
 if(now.quick_tab_key!==before.quick_tab_key||now.category!==before.category||now.sub_category_id!==before.sub_category_id){
  check(await db.from('products').update({category:before.category,sub_category_id:before.sub_category_id,quick_tab_key:before.quick_tab_key,...(before.quick_tab_key?{catalogue_item_id:null}:{})}).eq('id',before.id),'Restore original product placement');
  filed.push(before.id);
 }
}
const selected=[...new Set([...journal.products.map(p=>p.id),...ids])];
const visible=check(await db.rpc('set_customer_catalogue_scope',{p_products:selected}),'Restore Fresh/Non Veg publication');
const preservedIds=new Set(ids);
const categoryIds=new Set(audit.categories.filter(c=>preserved.some(p=>p.category===c.name)).map(c=>c.id));
const shelves=home.sections.filter(s=>s.enabled&&(
 home.pins.some(pin=>pin.section_key===s.key&&preservedIds.has(pin.product_id))
 || categoryIds.has(s.source_category_id)
 || /fresh chicken|today.?s catch|leafy greens|cooling gourds|village|vegetables|fresh fruits/i.test(s.title??'')
));
for(const section of shelves){
 check(await db.from('home_sections').update({enabled:section.enabled,sort_index:section.sort_index,title:section.title,subtitle:section.subtitle,bg_color:section.bg_color,band:section.band,band_theme:section.band_theme,text_color:section.text_color,display_layout:section.display_layout,banner_image_url:section.banner_image_url,source_category_id:section.source_category_id}).eq('key',section.key),'Restore Home shelf');
}
const after=check(await db.from('products').select('id,customer_visible,approval_status,image_url,price,unit,category,sub_category_id,quick_tab_key,product_variants(id,unit_type,quantity,price,stock_quantity)').in('id',ids),'Verify preserved products');
for(const before of preserved){
 const p=after.find(p=>p.id===before.id),old=current.find(p=>p.id===before.id);
 if(p.category!==before.category||p.quick_tab_key!==before.quick_tab_key||p.sub_category_id!==before.sub_category_id)throw Error('Placement verification failed.');
 if(p.price!==old.price||p.unit!==old.unit||JSON.stringify([...p.product_variants].sort((a,b)=>a.id.localeCompare(b.id)))!==JSON.stringify([...old.product_variants].sort((a,b)=>a.id.localeCompare(b.id))))throw Error('Price or stock changed during restoration.');
 if(p.image_url&&p.price>0&&!p.customer_visible)throw Error('A photographed preserved product is hidden.');
}
journal.preservedProductIds=ids;journal.preservedSections=shelves.map(s=>s.key);journal.visible=visible;
await writeFile('/private/tmp/kitchen-catalogue-apply-journal.json',JSON.stringify(journal,null,2),{mode:0o600});
console.log(JSON.stringify({preservedProducts:ids.length,visiblePreserved:after.filter(p=>p.customer_visible&&p.approval_status==='approved').length,totalVisible:visible,restoredEggPlacements:filed.length,restoredShelves:shelves.map(s=>s.title),pricesAndStock:'unchanged'}));

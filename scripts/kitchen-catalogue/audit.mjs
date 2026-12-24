import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
// Env injection via asm-exec; a local-runtime exception must be explicitly
// approved by the user before the separate runtime loader may be used.
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
if(!url || new URL(url).hostname!=='xzaldrqsrvwmxntgrvgc.supabase.co' || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw Error('Mumbai runtime credentials required.');
const {createClient}=require('@supabase/supabase-js');
const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+(r.error.code??'database')+').');return r.data;};
const products=[];
for(let offset=0;offset<20000;offset+=500){
 const rows=check(await db.from('products').select('id,store_id,name,unit,price,original_price,category,sub_category_id,image_url,quick_tab_key,approval_status,stock_status,stock_quantity,stock_tracking_enabled,product_variants(id,unit_type,quantity,price,original_price,is_default,stock_quantity,platform_markup)').order('id').range(offset,offset+499),'Read catalogue');
 products.push(...rows);if(rows.length<500)break;
}
const categories=check(await db.from('categories').select('id,name,section_id,sub_categories(id,name,sort_order,image_url)').order('name'),'Read taxonomy');
const stores=check(await db.from('stores').select('id,name'),'Read stores');
const content=check(await db.from('home_content').select('tab_key,home_tab_id,revision,content'),'Read Home sections');
const manifest=JSON.parse(await readFile(new URL('../../packages/kitchen-catalogue/catalogue.json',import.meta.url)));
const {itemReadiness}=require('../../packages/kitchen-catalogue/readiness.cjs');
const mapped=products.map(p=>({...p,imageUrl:p.image_url,variants:p.product_variants.map(v=>({...v,unitType:v.unit_type}))}));
const rows=manifest.sections.flatMap(s=>s.items.map(item=>({...item,section:s.title,sectionId:s.id,department:s.department,...itemReadiness(item,mapped)})));
const file='/private/tmp/kitchen-catalogue-audit.json';
await writeFile(file,JSON.stringify({auditedAt:new Date().toISOString(),products,categories,stores,content,rows},null,2),{mode:0o600});
console.log(JSON.stringify({project:'Mumbai verified',products:products.length,requested:rows.length,matched:rows.filter(r=>r.matches.length).length,unmatched:rows.filter(r=>!r.matches.length).map(r=>r.name),report:file}));

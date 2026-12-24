// Read-only current taxonomy and commission audit. No customer data or secrets.
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+').');return r.data;};
const [sections,categories,subcategories,products,rates,platform]=await Promise.all([
 db.from('category_sections').select('*'),db.from('categories').select('*'),db.from('sub_categories').select('*'),
 db.from('products').select('id,name,category,sub_category_id,quick_tab_key,catalogue_item_id,image_url,customer_visible,approval_status,price,unit,store_id'),
 db.from('category_commission_rates').select('category,commission_rate'),db.from('platform_settings').select('commission_rate').limit(1).single(),
]).then((results)=>results.map((r,i)=>check(r,['Departments','Categories','Subcategories','Products','Rates','Default rate'][i])));
await writeFile('/private/tmp/kitchen-taxonomy-audit.json',JSON.stringify({auditedAt:new Date().toISOString(),sections,categories,subcategories,products,rates,platform},null,2),{mode:0o600});
const general=subcategories.filter(s=>s.name.trim().toLowerCase()==='general');
console.log(JSON.stringify({departments:sections.length,categories:categories.length,subcategories:subcategories.length,general:general.length,generalLinkedProducts:products.filter(p=>general.some(s=>s.id===p.sub_category_id)).length,rates,defaultRate:platform.commission_rate,visibleCategories:[...new Set(products.filter(p=>p.customer_visible).map(p=>p.category))],audit:'/private/tmp/kitchen-taxonomy-audit.json'}));

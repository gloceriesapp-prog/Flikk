import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const audit=JSON.parse(await readFile('/private/tmp/kitchen-taxonomy-audit.json'));
const category=audit.categories.find(c=>c.name==='Fresh Vegetables');
const stores=[...new Set(audit.products.map(p=>p.store_id))];
const r=await db.from('sub_categories').select('id,name,image_url,sort_order,categories!inner(name,is_active),products!inner(count)')
.eq('category_id',category.id).eq('is_active',true).eq('categories.is_active',true)
.eq('products.approval_status','approved').eq('products.customer_visible',true)
.eq('products.preorder_enabled',false).is('products.quick_tab_key',null)
.in('products.store_id',stores).not('products.image_url','is',null).neq('products.image_url','')
.order('sort_order').order('name').limit(101);
if(r.error){console.log(JSON.stringify({code:r.error.code,message:r.error.message}));process.exit(1);}
console.log(JSON.stringify(r.data.map(row=>({name:row.name,count:row.products?.[0]?.count}))));

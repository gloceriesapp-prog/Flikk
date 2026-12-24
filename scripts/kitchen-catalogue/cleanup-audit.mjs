import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const tables=['products','product_variants','categories','sub_categories','catalogue_items','customer_catalogue_selection','home_section_products','today_grid_products'];
const state={};
for(const table of tables){const r=await db.from(table).select('*');if(r.error){if(table==='today_grid_products')continue;throw Error('Audit '+table+' failed ('+r.error.code+')');}state[table]=r.data;}
await writeFile('/private/tmp/catalogue-cleanup-audit.json',JSON.stringify(state,null,2),{mode:0o600});
console.log(JSON.stringify({products:state.products.length,variants:state.product_variants.length,selected:state.customer_catalogue_selection.length,audit:'/private/tmp/catalogue-cleanup-audit.json'}));

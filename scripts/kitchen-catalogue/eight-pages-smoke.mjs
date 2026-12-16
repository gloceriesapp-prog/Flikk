import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const store=await db.from('stores').select('lat,lng').eq('name','Ammanna Enterprises').single();if(store.error)throw Error('Store check failed');
const coords=new URLSearchParams({lat:String(store.data.lat),lng:String(store.data.lng)});
async function get(path){const r=await fetch('http://127.0.0.1:4000'+path,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('API failed '+r.status+' '+path.split('?')[0]);return r.json();}
async function all(path,parameters){const rows=[];let after=null;do{const q=new URLSearchParams(coords);for(const [k,v] of Object.entries(parameters??{}))q.set(k,v);if(after)q.set('after',after);const page=await get(path+'?'+q);rows.push(...page.products);after=page.nextCursor;}while(after);return rows;}
const sections=await get('/category-sections'),pages=sections.flatMap(s=>s.categories);
const expected=[['Fruits & Veg',['Daily Needs','Vegetables','Gourds','Leafy Greens','Roots','Fruits']],['Meat & Fish',['Chicken','Nati Kori','Fish','Prawns & Crab']],['Dairy & Eggs',['Milk','Curd','Butter & Paneer','Eggs','Bread']],['Rice, Atta & Dal',['Rice','Atta','Flours','Dals','Rava & Poha']],['Oil & Masala',['Oil','Ghee','Powders','Whole Spices','Ready Masala','Fish Masala']],['Cooking Needs',['Salt & Sugar','Pastes','Dry Fruits','Pickles']],['Breakfast',['Ready to Eat','Mixes','Noodles','Spreads','Sauces']],['Tea & Coffee',['Tea','Coffee','Health Drinks']]];
if(JSON.stringify(pages.map(p=>p.name))!==JSON.stringify(expected.map(p=>p[0])))throw Error('Page names differ');
const union=new Set(),report=[];
for(const [name,labels] of expected){const page=pages.find(p=>p.name===name),groups=await get('/categories/'+page.id+'/subcategories?'+coords);
 if(JSON.stringify(groups.map(g=>g.name))!==JSON.stringify(labels))throw Error('Sidebar differs for '+name);
 const products=await all('/browse/category',{category:page.id});
 const legacy=await get('/categories/'+page.id+'/products?'+coords);if(legacy.length!==Math.min(60,products.length)||legacy.some(p=>!products.some(a=>a.id===p.id)))throw Error('Legacy page endpoint mismatch');
 if(products.length!==groups.reduce((sum,g)=>sum+g.item_count,0))throw Error('Sidebar counts differ from All: '+name);
 for(const p of products){if(union.has(p.id))throw Error('Product duplicated across pages');union.add(p.id);}
 // Verify every nonempty group, including groups below the previous threshold.
 for(const group of groups){if(!group.item_count)continue;const rows=await all('/browse/category',{subcategory:group.id});if(rows.length!==group.item_count||rows.some(p=>!products.some(a=>a.id===p.id)))throw Error('Sidebar product mismatch: '+name+'/'+group.name);}
 report.push({name,products:products.length,sidebar:groups.map(g=>({name:g.name,items:g.item_count}))});
}
const catalogue=await all('/browse/catalog');if(catalogue.length!==union.size||catalogue.some(p=>!union.has(p.id)))throw Error('Products missing from the eight-page structure');
const result={pages:8,uniqueProducts:union.size,oneRupee:catalogue.filter(p=>Number(p.price)===1).length,report};
await writeFile('/private/tmp/eight-category-pages-verification.json',JSON.stringify(result,null,2),{mode:0o600});
console.log(JSON.stringify(result));

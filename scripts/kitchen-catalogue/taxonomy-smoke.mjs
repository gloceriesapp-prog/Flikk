import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const store=await db.from('stores').select('lat,lng').eq('name','Ammanna Enterprises').single();
if(store.error)throw Error('Could not read public store delivery point.');
const coordinates=new URLSearchParams({lat:String(store.data.lat),lng:String(store.data.lng)});
async function get(path){const r=await fetch('http://127.0.0.1:4000'+path,{signal:AbortSignal.timeout(20000)});const body=await r.json();if(!r.ok)throw Error('API smoke failed: '+r.status+' '+path.split('?')[0]);return body;}
const sections=await get('/category-sections');
if(sections.length!==3)throw Error('Unexpected main categories.');
const categories=await get('/categories');
const vegetables=categories.find(c=>c.name==='Fruits & Vegetables');
const meat=categories.find(c=>c.name==='Meat, Poultry & Seafood');
if(!vegetables||!meat)throw Error('Fresh categories missing.');
const chips=await get('/categories/'+vegetables.id+'/subcategories?'+coordinates);
if(chips.some(c=>c.item_count<3||/general|^all$/i.test(c.name)))throw Error('Invalid chip published.');
const page=await get('/browse/category?category='+vegetables.id+'&'+coordinates);
if(!page.products.length||page.products.some(p=>p.category!=='Fruits & Vegetables'))throw Error('Category All list is incorrect.');
if(chips.length){const filtered=await get('/browse/category?subcategory='+chips[0].id+'&'+coordinates);if(!filtered.products.length||filtered.products.some(p=>p.sub_category_id!==chips[0].id))throw Error('Chip filter returned incorrect items.');}
for(const [name,expected] of [['White Pomfret',false],['Broiler Skinless Chicken',true]]){
 const r=await db.rpc('is_meat_delivery_product',{category:'Meat, Poultry & Seafood',name});
 if(r.error||r.data!==expected)throw Error('Meat preparation classification mismatch.');
}
console.log(JSON.stringify({mainCategories:sections.map(s=>s.name),populatedCategories:categories.length,vegetableChips:chips.map(c=>c.name),allListProducts:page.products.length,pagination:!!page.nextCursor,chipFiltering:'verified in the same category route',meatAndSeafoodTiming:'verified'}));

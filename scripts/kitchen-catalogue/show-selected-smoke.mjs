import {createRequire} from 'node:module';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const store=await db.from('stores').select('lat,lng').eq('name','Ammanna Enterprises').single();if(store.error)throw Error('Store check failed');
const coordinates=new URLSearchParams({lat:String(store.data.lat),lng:String(store.data.lng)});
async function get(path){const r=await fetch('http://127.0.0.1:4000'+path,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('API check failed: '+r.status);return r.json();}
const sections=await get('/category-sections');
if(sections.length!==3)throw Error('Expected three category sections');
const categories=sections.flatMap(s=>s.categories);
const ids=new Set();let photoPending=0,oneRupee=0;
for(const name of ['Fruits & Vegetables','Pickles & Papad']){
 const category=categories.find(c=>c.name===name);if(!category)throw Error('Category missing');
 let after=null;
 do{
  const params=new URLSearchParams(coordinates);params.set('category',category.id);if(after)params.set('after',after);
  const page=await get('/browse/category?'+params);
  for(const p of page.products){if(ids.has(p.id))throw Error('Duplicate pagination row');ids.add(p.id);if(!p.image_url)photoPending++;if(Number(p.price)===1)oneRupee++;}
  after=page.nextCursor;
 }while(after);
}
if(!oneRupee||!photoPending)throw Error('Missing ₹1 or photo-pending items in browse API');
const vegetable=categories.find(c=>c.name==='Fruits & Vegetables');
const chips=await get('/categories/'+vegetable.id+'/subcategories?'+coordinates);
if(!chips.some(c=>c.name==='Fruits'))throw Error('Fruits chip missing');
console.log(JSON.stringify({sections:sections.map(s=>({name:s.name,categories:s.categories.map(c=>c.name)})),checkedProducts:ids.size,oneRupeeProducts:oneRupee,photoPendingProducts:photoPending,fruitsChip:'visible'}));

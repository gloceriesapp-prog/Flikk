import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createSection,validateContent} from '../../packages/home-content/index.js';
const require=createRequire(new URL('../../apps/admin/package.json',import.meta.url));
const {createClient}=require('@supabase/supabase-js');
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const check=(r,label)=>{if(r.error)throw Error(label+' failed ('+r.error.code+').');return r.data;};
const manifest=JSON.parse(await readFile(new URL('../../packages/kitchen-catalogue/catalogue.json',import.meta.url)));
const journal=JSON.parse(await readFile('/private/tmp/kitchen-catalogue-apply-journal.json'));
if(!journal.scopeEnabled)throw Error('Publish the reviewed catalogue before adding its shelves.');
const sections=check(await db.from('home_sections').select('*').order('sort_index'),'Read Home shelves');
const pins=check(await db.from('home_section_products').select('*'),'Read Home picks');
const grocery=check(await db.from('home_content').select('tab_key,revision,content').eq('tab_key','grocery').single(),'Read Grocery page');
await writeFile('/private/tmp/kitchen-catalogue-home-backup.json',JSON.stringify({sections,pins,grocery},null,2),{mode:0o600});
const contentSections=[];
const maxIndex=Math.max(...sections.filter(s=>s.key!=='brand-footer').map(s=>Number(s.sort_index)),0)+1;
for(const [index,section] of manifest.sections.entries()){
 const ids=journal.products.filter(p=>p.sectionId===section.id).map(p=>p.id);
 const key='custom-kitchen'+String(index+1).padStart(2,'0');
 check(await db.from('home_sections').upsert({key,title:section.title,subtitle:section.department,enabled:true,sort_index:maxIndex+index,is_custom:true,pinned_only:true,display_layout:'horizontal',bg_color:null}), 'Save Home shelf');
 check(await db.rpc('admin_set_home_section_products',{p_key:key,p_product_ids:ids}),'Save Home picks');
 contentSections.push({...createSection('products','kitchen-'+section.id,section.title),subtitle:section.department,layout:'horizontal',limit:6,hideWhenEmpty:true,buttonEnabled:true,buttonLabel:'View All',selection:{...createSection('products','selection').selection,mode:'manual',productIds:ids}});
}
// Retain the existing Grocery sections, in a disabled state for later reuse.
const oldSections=grocery.content.sections.filter(s=>!s.id.startsWith('kitchen-')).map(s=>s.kind==='footer'?s:{...s,enabled:false});
const next=validateContent({...grocery.content,sections:[...contentSections,...oldSections]});
const saved=check(await db.from('home_content').update({content:next}).eq('tab_key','grocery').eq('revision',grocery.revision).select('revision').maybeSingle(),'Publish Grocery groups');
if(!saved)throw Error('Grocery changed in another editor; review before publishing again.');
const footer=sections.find(s=>s.key==='brand-footer');
if(footer)check(await db.from('home_sections').update({sort_index:maxIndex+manifest.sections.length+1}).eq('key','brand-footer'),'Keep brand footer last');
console.log(JSON.stringify({homeShelves:manifest.sections.length,grocerySections:contentSections.length,revision:saved.revision,originalSections:'retained; original Grocery shelves disabled',backup:'/private/tmp/kitchen-catalogue-home-backup.json'}));

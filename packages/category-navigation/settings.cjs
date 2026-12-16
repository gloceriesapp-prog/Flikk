const MAIN_HEADINGS=['Fresh','Kitchen Staples','Snacks & Drinks'].map((name,i)=>({name,id:`82000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`}));
function entity(kind,id){const {CATEGORY_PAGES}=require('./pages.cjs');return kind==='main'?MAIN_HEADINGS.find(n=>n.id===id):kind==='category'?CATEGORY_PAGES.find(n=>n.id===id):kind==='sidebar'?CATEGORY_PAGES.flatMap(n=>n.groups).find(n=>n.id===id):undefined;}
function key(kind,id,field){return `catalogue.${kind}.${kind[0]}${Number(id.split('-').at(-1))}.${field}`;}
function text(copy,kind,id,field,fallback){const value=copy?.[key(kind,id,field)];return typeof value==='string'&&value.trim()?value.trim():fallback;}
function visible(copy,kind,id,fallback=true){const value=copy?.[key(kind,id,'visible')];return value==='true'?true:value==='false'?false:fallback;}
function patchNavigation(copy,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Choose an item to edit.');
 const {kind,id}=input;if(typeof id!=='string'||!entity(kind,id))throw Error('Choose an existing heading, category or sidebar item.');
 if(Object.keys(input).some(k=>!['kind','id','name','imageUrl','showOnHome','revision'].includes(k)))throw Error('Unsupported category setting.');
 const next={...copy};let changes=0;
 const save=(field,value,fallback)=>{const k=key(kind,id,field);if(value===fallback||value===null||value==='')delete next[k];else next[k]=value;changes++;};
 if('name' in input){if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>80)throw Error('Name must contain 1–80 characters.');save('name',input.name.trim(),entity(kind,id).name);}
 if('imageUrl' in input){
  if(kind==='main')throw Error('Upload images to categories or sidebar items.');
  const value=input.imageUrl;if(value!==null){if(typeof value!=='string'||value.length>500)throw Error('Choose a valid image.');let url;try{url=new URL(value);}catch{throw Error('Use an HTTPS image URL.');}if(url.protocol!=='https:'||url.username||url.password)throw Error('Use an HTTPS image URL.');}
  save('image',value,null);
 }
 if('showOnHome' in input){if(kind==='sidebar'||typeof input.showOnHome!=='boolean')throw Error('Home visibility applies to main headings and categories.');save('visible',String(input.showOnHome),'true');}
 if(!changes)throw Error('No changes to save.');
 if(Object.keys(next).length>300||new TextEncoder().encode(JSON.stringify(next)).length>=60000)throw Error('Too much saved content. Remove unused content before saving.');
 return next;
}
function isNavigationImageKey(value){return /^catalogue\.(category\.c|sidebar\.s)\d+\.image$/.test(value);}
module.exports={MAIN_HEADINGS,navigationKey:key,navigationText:text,navigationVisible:visible,patchNavigation,isNavigationImageKey};

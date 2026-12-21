const {test}=require('node:test'),assert=require('node:assert/strict');
const {CATEGORY_PAGES,groupedDirectory,sidebarGroups,groupForProduct}=require('./pages.cjs');
const {MAIN_HEADINGS,navigationKey,patchNavigation,isNavigationImageKey}=require('./settings.cjs');
test('saves sidebar artwork and labels without changing filing or other app content',()=>{
 const page=CATEGORY_PAGES[0],group=page.groups[0],original={'support.title':'Help'};
 const next=patchNavigation(original,{kind:'sidebar',id:group.id,name:'Daily Picks',imageUrl:'https://images.gloceries.com/categories/daily.webp'});
 const rows=sidebarGroups(page,[],next);assert.equal(rows[0].name,'Daily Picks');assert.equal(rows[0].image_url,'https://images.gloceries.com/categories/daily.webp');assert.equal(next['support.title'],'Help');assert.deepEqual(original,{'support.title':'Help'});
 assert.equal(groupForProduct({category:'Fruits & Vegetables',name:'Onion',sub_categories:{name:'Daily Essentials'}}),'Daily Needs');
});
test('main and category headings use stable identities and All uses the category image',()=>{
 let copy=patchNavigation({},{kind:'main',id:MAIN_HEADINGS[0].id,name:'Fresh Picks'});
 copy=patchNavigation(copy,{kind:'category',id:CATEGORY_PAGES[0].id,name:'Garden Fresh',imageUrl:'https://images.gloceries.com/categories/all.webp',showOnHome:false});
 const directory=groupedDirectory([],copy);assert.equal(directory[0].name,'Fresh Picks');assert.equal(directory[0].categories.length,3);assert.equal(directory[0].categories[0].name,'Garden Fresh');assert.equal(directory[0].categories[0].show_on_home,false);
 assert.equal(sidebarGroups(CATEGORY_PAGES[0],[],copy)[0].page_image_url,'https://images.gloceries.com/categories/all.webp');
});
test('empty groups can receive images, and reset removes only their override',()=>{
 const page=CATEGORY_PAGES[2],bread=page.groups.find(g=>g.name==='Bread');let copy=patchNavigation({},{kind:'sidebar',id:bread.id,imageUrl:'https://images.gloceries.com/categories/bread.webp'});
 assert.equal(sidebarGroups(page,[],copy).find(g=>g.id===bread.id).image_url,'https://images.gloceries.com/categories/bread.webp');
 copy=patchNavigation(copy,{kind:'sidebar',id:bread.id,imageUrl:null});assert.equal(copy[navigationKey('sidebar',bread.id,'image')],undefined);
});
test('rejects unknown IDs, unsafe images and changes outside navigation settings',()=>{
 for(const change of [{kind:'sidebar',id:'x',name:'x'},{kind:'sidebar',id:CATEGORY_PAGES[0].groups[0].id,imageUrl:'javascript:alert(1)'},{kind:'main',id:MAIN_HEADINGS[0].id,imageUrl:'https://x.test/a.webp'},{kind:'category',id:CATEGORY_PAGES[0].id,price:1},{kind:'sidebar',id:CATEGORY_PAGES[0].groups[0].id,showOnHome:true}])assert.throws(()=>patchNavigation({},change));
 assert.equal(isNavigationImageKey(navigationKey('sidebar',CATEGORY_PAGES[0].groups[0].id,'image')),true);
});

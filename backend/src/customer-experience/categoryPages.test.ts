import {expect,it,vi} from 'vitest';
vi.mock('../db/supabase.js',()=>({supabase:{}}));
import {CATEGORY_PAGES,pageForProduct,groupForProduct,groupedDirectory,groupedMatches,groupedProductPage,sidebarGroups,type PageProduct} from './categoryPages.js';
function product(id:string,category:string,name:string,sub:string,price=1):PageProduct{return {id,category,name,price,original_price:null,is_veg:true,brand_name:null,image_url:null,sub_categories:{id:'sub-'+id,name:sub,category_id:'category-'+category}};}
it('exposes exactly the eight requested pages and ordered sidebar labels',()=>{
 expect(CATEGORY_PAGES.map(p=>p.name)).toEqual(['Fruits & Veg','Meat & Fish','Dairy & Eggs','Rice, Atta & Dal','Oil & Masala','Cooking Needs','Breakfast','Tea & Coffee','Sweets']);
 expect(CATEGORY_PAGES[0]!.groups.map(g=>g.name)).toEqual(['Daily Needs','Vegetables','Gourds','Leafy Greens','Roots','Fruits']);
 expect(groupedDirectory([]).flatMap(s=>s.categories)).toHaveLength(9);
});
it.each([
 ['Fruits & Vegetables','Onion','Daily Essentials','Fruits & Veg','Daily Needs'],
 ['Meat, Poultry & Seafood','Nati Kori Chicken Meat - 1','Nati Kori','Meat & Fish','Nati Kori'],
 ['Dairy & Eggs','White Eggs','Eggs','Dairy & Eggs','Eggs'],
 ['Bakery','Sandwich Bread','Bakery','Dairy & Eggs','Bread'],
 ['Dals & Pulses','Elite Soya Chunks','Dals & Pulses','Rice, Atta & Dal','Dals'],
 ['Rava, Poha & Vermicelli','Bambino Vermicelli','Rava, Poha & Vermicelli','Rice, Atta & Dal','Rava & Poha'],
 ['Oil & Ghee','Nandini Ghee','Ghee','Oil & Masala','Ghee'],
 ['Masalas & Spices','Cardamom','Whole Spices','Oil & Masala','Whole Spices'],
 ['Fish & Meat Masalas','Chicken Sukka','Fish & Meat Masalas','Oil & Masala','Fish Masala'],
 ['Cooking Essentials','Pista Unsalted','Cooking Essentials','Cooking Needs','Dry Fruits'],
 ['Cooking Essentials','MTR Rice Idli Mix','Cooking Essentials','Breakfast','Mixes'],
 ['Breakfast & Spreads','Traditional Neer Dosa','Breakfast & Spreads','Breakfast','Ready to Eat'],
 ['Breakfast & Spreads','Maggi Noodles','Noodles & Instant','Breakfast','Noodles'],
 ['Breakfast & Spreads','Veg Mayonnaise','Breakfast & Spreads','Breakfast','Spreads'],
 ['Breakfast & Spreads','Bon Soy Sauce','Breakfast & Spreads','Breakfast','Sauces'],
 ['Tea, Coffee & Health Drinks','Boost','Health Drinks','Tea & Coffee','Health Drinks'],
 ['Tea, Coffee & Health Drinks','Aathmik Herbal Coffee, Immunity Booster','Health Drinks','Tea & Coffee','Coffee'],
])('classifies %s / %s without changing accounting data',(category,name,sub,page,group)=>{
 const p=product('p',category,name,sub);expect(pageForProduct(p)?.name).toBe(page);expect(groupForProduct(p)).toBe(group);expect(p.category).toBe(category);expect(p.price).toBe(1);
});
it('keeps small groups and empty Bread visible, using counts rather than suppressing labels',()=>{
 const page=CATEGORY_PAGES[2]!;const groups=sidebarGroups(page,[product('a','Dairy & Eggs','White Eggs','Eggs')]);
 expect(groups.find(g=>g.name==='Eggs')?.item_count).toBe(1);expect(groups.find(g=>g.name==='Bread')?.item_count).toBe(0);
});
it('filters within a grouped page, then applies sort and stable cursor paging',()=>{
 const rows=[product('c','Oil & Ghee','Oil','Cooking Oil',20),product('b','Masalas & Spices','Turmeric','Powders',1),product('a','Oil & Ghee','Ghee','Ghee',20)];
 const available=groupedMatches(rows,CATEGORY_PAGES[4]!.id);expect(available).toHaveLength(3);
 const filter={type:'',brand:'',veg:false,deals:false,sort:'price-low'};
 const first=groupedProductPage(available,filter,null,2);expect(first.map(p=>p.id)).toEqual(['b','c']);
 expect(groupedProductPage(available,filter,first[1]!,2).map(p=>p.id)).toEqual(['a']);
 expect(groupedMatches(rows,CATEGORY_PAGES[4]!.id,'Powders').map(p=>p.id)).toEqual(['b']);
});

it('sweets have their own page, filed by sub-category',()=>{
 const sweets=CATEGORY_PAGES.find(p=>p.name==='Sweets')!;
 expect(pageForProduct(product('s','Sweets','Ladoo','Laddu'))).toBe(sweets);
 expect(groupForProduct(product('s','Sweets','Ladoo','Laddu'))).toBe('Laddu');
 expect(groupForProduct(product('o','Sweets','Ajmir Cake','Cake'))).toBe('Other Sweets');
});

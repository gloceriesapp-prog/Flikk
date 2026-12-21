// Reviewed expansion sources only. Unlisted departments remain unpublished.
const {namedChip}=require('../category-navigation/placement.cjs');
function expandedPlacement(product) {
 const n=product.name.toLowerCase(), old=product.category;
 let category=null,chip=null;
 if(old==='Fresh Fruits'){category='Fruits & Vegetables';chip='Fruits';}
 else if(old==='Butter, Cheese & Paneer'){
  category=/pazzta|mayonnaise/.test(n)?'Breakfast & Spreads':'Dairy & Eggs';
  chip=category==='Dairy & Eggs'?'Butter & Paneer':/pazzta/.test(n)?'Noodles & Instant':null;
 }
 else if(old==='Milk & Dairy Drinks'){category='Dairy & Eggs';chip='Milk';}
 else if(old==='Rice, Atta & Dal'){category=/chicken/.test(n)?'Fish & Meat Masalas':'Rice, Atta & Flours';}
 else if(old==='Noodles & Instant Food'){
  category=/vermicelli/.test(n)?'Rava, Poha & Vermicelli':'Breakfast & Spreads';
  chip=category==='Breakfast & Spreads'?'Noodles & Instant':null;
 }
 else if(old==='Oils & Ghee')category='Oil & Ghee';
 else if(old==='Spices & Masala'){
  category=/chicken|fish|prawn|squid|pork|mutton|beef|meat|kabab/.test(n)?'Fish & Meat Masalas':/salt/.test(n)?'Salt, Sugar & Jaggery':/coconut powder|cocoa/.test(n)?'Cooking Essentials':/buns mix|goli baje/.test(n)?'Breakfast & Spreads':'Masalas & Spices';
  if(category==='Masalas & Spices')chip=/grinder|kasuri methi/.test(n)?'Whole Spices':/masala|bath|pulao|podi|puliyogare|samosa/.test(n)?'Ready Masalas':'Powders';
 }
 else if(old==='Sugar & Jaggery')category='Salt, Sugar & Jaggery';
 else if(old==='Dry Fruits & Nuts')category='Cooking Essentials';
 else if(old==='Pickles, Pastes & Sauces')category=/vinegar/.test(n)?'Cooking Essentials':/ghee roast/.test(n)?'Fish & Meat Masalas':/pickle|chutney/.test(n)?'Pickles & Papad':'Breakfast & Spreads';
 else if(old==='Breakfast & Cereals')category='Breakfast & Spreads';
 else if(old==='Tea & Coffee'&&!/cheese nuggets/.test(n))category='Tea, Coffee & Health Drinks';
 if(!category)return null;
 return {category,chip:chip??namedChip(category,product.name)??category};
}
module.exports={expandedPlacement};

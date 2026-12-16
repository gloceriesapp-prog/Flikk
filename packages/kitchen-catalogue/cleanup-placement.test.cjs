const {test}=require('node:test');
const assert=require('node:assert/strict');
const {expandedPlacement}=require('./cleanup-placement.cjs');
const {namedChip}=require('../category-navigation/placement.cjs');
test('moves pasta and mayonnaise out of dairy, retaining cheese',()=>{
 assert.deepEqual(expandedPlacement({category:'Butter, Cheese & Paneer',name:'Maggi Pazzta Cheese Macaroni'}),{category:'Breakfast & Spreads',chip:'Noodles & Instant'});
 assert.equal(expandedPlacement({category:'Butter, Cheese & Paneer',name:'Amul Processed Cheese Block'}).chip,'Butter & Paneer');
 assert.equal(expandedPlacement({category:'Butter, Cheese & Paneer',name:'Veg Mayonnaise'}).category,'Breakfast & Spreads');
});
test('separates meat masala, salt, powders and whole spices',()=>{
 const place=name=>expandedPlacement({category:'Spices & Masala',name});
 assert.equal(place('S.R.R Coorg Pork Masala').category,'Fish & Meat Masalas');
 assert.equal(place('TATA Himalayan Rock Salt').category,'Salt, Sugar & Jaggery');
 assert.equal(place('Everest Cumin Powder').chip,'Powders');
 assert.equal(place('Keya Black Pepper Grinder').chip,'Whole Spices');
 assert.equal(namedChip('Masalas & Spices','Elakki (Cardamom)'),'Whole Spices');
 assert.equal(namedChip('Masalas & Spices','MTR Byadagi Chilli Powder'),'Powders');
});
test('vermicelli stays with rava and other instant foods receive a chip',()=>{
 assert.equal(expandedPlacement({category:'Noodles & Instant Food',name:'Bambino Long Vermicelli, 300 g'}).category,'Rava, Poha & Vermicelli');
 assert.equal(expandedPlacement({category:'Noodles & Instant Food',name:'Chings Noodles'}).chip,'Noodles & Instant');
});
test('never opts excluded frozen snacks or unrelated departments into launch',()=>{
 for(const category of ['Frozen Snacks','Personal Health','Toys & Games'])assert.equal(expandedPlacement({category,name:'Product'}),null);
 assert.equal(expandedPlacement({category:'Tea & Coffee',name:'Amul Happy Treats Poppon Cheese Nuggets'}),null);
 assert.equal(expandedPlacement({category:'Fresh Fruits',name:'Dragon Fruit'}).chip,'Fruits');
});

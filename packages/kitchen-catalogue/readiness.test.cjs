const {test}=require('node:test');
const assert=require('node:assert/strict');
const {itemReadiness,samePack}=require('./readiness.cjs');
test('does not confuse a brand drink with the similarly named sweet',()=>{
 const r=itemReadiness({name:'Boost',aliases:['Boost Chocolate Health Drink'],unit:'500 g',price:235},[{id:'sweet',name:'Boost Burfi',unit:'1 kg',imageUrl:'photo'}]);
 assert.equal(r.matches.length,0);assert.equal(r.ready,false);
});
test('matches converted weight and volume without confusing the two',()=>{
 assert.equal(samePack('1 kg','1000 g'),true);assert.equal(samePack('1 l','1000 ml'),true);assert.equal(samePack('500 g','500 ml'),false);
});
test('keeps explicit pack differences and duplicate butter listings in review',()=>{
 const item={name:'Amul Butter',aliases:['Amul Butter 50g','Amul Butter, 50g'],unit:'50 g',price:35};
 const products=['Amul Butter 50g','Amul Butter, 50g'].map((name,i)=>({id:String(i),name,unit:'50 g',imageUrl:'photo'}));
 assert.ok(itemReadiness(item,products).reasons.includes('Duplicate review'));
 assert.ok(itemReadiness({...item,unit:'100 g'},products).reasons.includes('Pack review'));
});
test('flags image missing on a matched product',()=>{
 const r=itemReadiness({name:'Eggs',unit:'1 pc',price:8.5},[{id:'egg',name:'Eggs',unit:'1 pc'}]);
 assert.ok(r.reasons.includes('Image pending'));assert.equal(r.ready,false);
});
const {preserveExistingFreshProduct}=require('./preservation.cjs');
test('grocery restrictions preserve existing Fresh and Non Veg departments',()=>{
 for(const product of [{category:'Non Veg',quick_tab_key:'meat'},{category:'Fresh Vegetables'},{category:'Village Fresh'},{category:'Fresh Fruits'},{category:'Herbs & Greens'}])assert.equal(preserveExistingFreshProduct(product),true);
 assert.equal(preserveExistingFreshProduct({category:'Fish & Meat Masalas'}),false);
 assert.equal(preserveExistingFreshProduct({category:'Sweets & Chocolates'}),false);
});
test('preserves the approved category names without republishing held items',()=>{
 for(const category of ['Fruits & Vegetables','Meat, Poultry & Seafood']) {
  assert.equal(preserveExistingFreshProduct({category,customer_visible:true}),true);
  assert.equal(preserveExistingFreshProduct({category,customer_visible:false}),false);
 }
 assert.equal(preserveExistingFreshProduct({category:'Fresh Fruits',quick_tab_key:'fresh',customer_visible:false}),false);
});

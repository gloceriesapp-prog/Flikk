import { expect, it } from 'vitest';
import manifest from '../../../packages/fresh-catalogue/catalogue.json';
import { productWrite, buildFreshContent } from '../../../scripts/fresh-catalogue/operations.mjs';
import { matchCandidates } from '../../../scripts/fresh-catalogue/match.mjs';
import { createSection } from '../../../packages/home-content/index.js';
import { packLabel } from '../../../packages/product-options/pack-label.cjs';
import { freshSectionBand } from '../../../packages/home-content/freshCatalogueBands.js';
it('contains exactly 41 vegetables and 25 Village Fresh items with no duplicates', () => {
  expect(manifest.groups.filter(g=>g.placement==='everyday').flatMap(g=>g.items)).toHaveLength(41);
  expect(manifest.groups.filter(g=>g.placement==='village').flatMap(g=>g.items)).toHaveLength(25);
  const names=manifest.groups.flatMap(g=>g.items.map(i=>i.name));
  expect(new Set(names).size).toBe(66);
});
it('matches local-name suffixes without confusing normal and local ridge gourds', () => {
  const products=[{id:'a',name:'Ridge Gourd (Heerekayi)',category:'Fresh Vegetables'}, {id:'b',name:'Local Ridge Gourd (Heerekayi)',category:'Fresh Vegetables'}];
  expect(matchCandidates({name:'Ridge Gourd',aliases:[]},products).map(p=>p.id)).toEqual(['a']);
  expect(matchCandidates({name:'Palak (Spinach)',aliases:[]},[{id:'p',name:'Palak (Spinach) - Palak Soppu',category:'Fresh Vegetables'}]).map(p=>p.id)).toEqual(['p']);
});
it('preserves counted stock and pack identity while applying the supplied unit and price', () => {
  const p={id:'product',name:'Mint leaves (Pudina)',local_name:'Pudina',image_url:'keep.webp',product_variants:[{id:'pack',unit_type:'g',quantity:50,price:1,original_price:1,stock_quantity:15}]};
  const write=productWrite({name:'Mint Leaves',unit:'bunch',price:10},p,'sub','Fresh Vegetables');
  expect(write.p_fields).toMatchObject({unit:'1 bunch',price:10,sub_category_id:'sub'});
  expect(write.p_fields).not.toHaveProperty('image_url');
  expect(write.p_fields).not.toHaveProperty('local_name');
  expect(write.p_variants).toEqual([{id:'pack',unit_type:'pc',quantity:1,price:10,original_price:null,stock_quantity:15}]);
  expect(()=>productWrite({name:'Mint',unit:'kg',price:0},p,'sub','category')).toThrow();
  expect(()=>productWrite({name:'Mint',unit:'kg',price:10},{...p,product_variants:[...p.product_variants,...p.product_variants]},'sub','category')).toThrow(/multiple packs/);
});
it('preserves Fruit choices and footer while replacing legacy vegetable/village sections', () => {
  const fruit={...createSection('products','exotic','Exotic Fruits'),freshPlacement:'fruits',selection:{...createSection('products','x').selection,mode:'manual',productIds:['fruit']}};
  const footer=createSection('footer','brand-footer','Brand');
  const content={schemaVersion:1,tabTitle:'Fresh',enabled:true,sections:[{...createSection('products','old','Old'),freshPlacement:'everyday'},fruit,footer]};
  const rows=[{name:'Onion',productId:'11111111-1111-4111-8111-111111111111'}];
  // Published selection requires real UUIDs; preserve the unchanged Fruit row.
  fruit.selection.productIds=['22222222-2222-4222-8222-222222222222'];
  const next=buildFreshContent(content,manifest,rows);
  expect(next.sections.some(s=>s.id==='old')).toBe(false);
  expect(next.sections.find(s=>s.id==='exotic')).toEqual(fruit);
  expect(next.sections.find(s=>s.id==='brand-footer')).toEqual(footer);
  expect(next.sections.find(s=>s.id==='veg-daily-essentials')!.selection.productIds).toEqual([rows[0].productId]);
  expect(next.sections.find(s=>s.id==='village-roots')!.selection.productIds).toEqual([]);
});
it('keeps bunch and box labels on counted packs without relabelling weighed products', () => {
  expect(packLabel('pc',1,'1 bunch')).toBe('1 bunch');
  expect(packLabel('pc',1,'1 box')).toBe('1 box');
  expect(packLabel('kg',1,'1 bunch')).toBe('1 kg');
  expect(packLabel('g',500,'1 box')).toBe('500 g');
  expect(packLabel('pc',2,'1 bunch')).toBe('2 pc');
  expect(freshSectionBand('veg-leafy-greens')).toBe('green');
  expect(freshSectionBand('veg-cooling-gourds')).toBe('aqua');
  expect(freshSectionBand('village-roots')).toBe('village-roots');
  expect(freshSectionBand('veg-daily-essentials')).toBeUndefined();
});

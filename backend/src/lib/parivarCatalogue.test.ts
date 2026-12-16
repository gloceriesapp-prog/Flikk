import {describe,it,expect} from 'vitest';
import {selectSweetsShelf} from '../../../apps/customer/src/screens/home/sweets/catalogue/shelves';
import manifest from '../../../packages/parivar-catalogue/products.json';
import type {Product} from '../../../apps/customer/src/screens/home/products/types';
const product=(name:string,price=820)=>({id:name,name,price,weight:'1 kg'} as Product);
describe('Parivar real catalogue shelves',()=>{
 it('contains exactly 104 unique source codes and names',()=>{
  expect(manifest).toHaveLength(104);expect(new Set(manifest.map(p=>p.code)).size).toBe(104);
  expect(new Set(manifest.map(p=>p.name)).size).toBe(104);
 });
 it('never substitutes invented products when stock data is absent',()=>{
  expect(selectSweetsShelf([], 'kaju')).toEqual([]);
  expect(selectSweetsShelf([product('Sample Kaju')], 'kaju')).toEqual([]);
 });
 it('keeps boondi laddu out of Namkeen and retains the actual price',()=>{
  const snack=product('Kara Boondi',400);
  expect(selectSweetsShelf([product('Boondi Laddu'),snack],'namkeen')).toEqual([snack]);
 });
 it('preserves actual images, IDs, stock and 1 kg prices without multiplying packs',()=>{
  const p={...product('Kaju Barfi',1400),imageUrl:'https://images.gloceries.com/products/example.webp',isAvailable:false};
  expect(selectSweetsShelf([p],'kaju')[0]).toBe(p);
 });
 it('includes all 14 Bengali products and all 24 Namkeen products',()=>{
  const products=manifest.map(p=>product(p.name));
  expect(selectSweetsShelf(products,'bengali')).toHaveLength(14);
  expect(selectSweetsShelf(products,'namkeen')).toHaveLength(24);
 });
});

// @ts-expect-error Node import utility is intentionally standalone JavaScript.
import {catalogueWrite} from '../../../scripts/parivar/catalogue-write.mjs';
describe('Parivar Admin import boundary',()=>{
 const fields={productId:null,storeId:'shop',name:'Ajmir Cake',price:820,imageUrl:'https://images.gloceries.com/products/example.webp',category:'Sweets & Chocolates',subCategoryId:'indian',pack:undefined,stock:undefined};
 it('publishes through the Admin path instead of holding partner drafts',()=>{
  const write=catalogueWrite(fields);
  expect(write.rpc).toBe('save_catalogue_product');expect(write.args.p_store).toBeNull();
  expect(write.args.p_fields.approval_status).toBe('approved');expect(write.args.p_fields.store_id).toBe('shop');
 });
 it('preserves the existing 1 kg pack identity and stock count',()=>{
  const write=catalogueWrite({...fields,productId:'existing',pack:{id:'pack',stock_quantity:7}});
  expect(write.rpc).toBe('save_catalogue_product_with_image_style');
  expect(write.args.p_variants).toEqual([{id:'pack',unit_type:'kg',quantity:1,price:820,original_price:null,stock_quantity:7}]);
 });
 it('does not invent stock, MRP or fractional prices',()=>{
  const write=catalogueWrite({...fields,price:1});
  expect(write.args.p_variants[0]).toMatchObject({quantity:1,unit_type:'kg',price:1,stock_quantity:0,original_price:null});
  expect(write.args.p_fields.stock_status).toBe('out_of_stock');
 });
});

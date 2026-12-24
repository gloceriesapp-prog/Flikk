// Shared shopper hierarchy; database reads remain server-only.
import {supabase} from '../db/supabase.js';
import { onInventoryCacheInvalidate } from '../middleware/shortCache.js';
import {pageForProduct,type PageProduct} from '../../../packages/category-navigation/pages.cjs';
export * from '../../../packages/category-navigation/pages.cjs';
let settingsCache:{expires:number;promise:Promise<Record<string,unknown>>}|undefined;
export function invalidateNavigationCopy(){settingsCache=undefined;}
export function navigationCopy():Promise<Record<string,unknown>>{
 if(settingsCache&&settingsCache.expires>Date.now())return settingsCache.promise;
 const promise=(async()=>{const r=await supabase.from('app_content').select('copy').eq('id',true).maybeSingle();if(r.error)throw r.error;return r.data?.copy??{};})();
 settingsCache={expires:Date.now()+15_000,promise};promise.catch(()=>{if(settingsCache?.promise===promise)settingsCache=undefined;});return promise;
}
// Cache metadata only, never cart/inventory/customer data. The final hydration
// still verifies publication and delivery stores for each requested page.
const cache=new Map<string,{expires:number;promise:Promise<PageProduct[]>}>();
export function invalidatePageProductsCache(){cache.clear();}
onInventoryCacheInvalidate(invalidatePageProductsCache);
export function pageProducts(stores?:string[]):Promise<PageProduct[]> {
 const key=stores?[...stores].sort().join(','):'directory';const hit=cache.get(key);if(hit&&hit.expires>Date.now())return hit.promise;
 const promise=(async()=>{
  if(stores&&!stores.length)return [];
  const rows:PageProduct[]=[];
  for(let offset=0;;offset+=500){
   let query=supabase.from('products').select('id,name,category,price,original_price,is_veg,brand_name,image_url,sub_categories!inner(id,name,image_url,category_id,categories!inner(image_url,show_on_home,is_active))')
    .eq('approval_status','approved').eq('customer_visible',true).eq('preorder_enabled',false).is('quick_tab_key',null)
    .eq('sub_categories.is_active',true).eq('sub_categories.categories.is_active',true)
    .order('id').range(offset,offset+499);
   if(stores)query=query.in('store_id',stores);
   const r=await query;if(r.error)throw r.error;
   rows.push(...r.data as unknown as PageProduct[]);if(r.data.length<500)break;
  }
  return rows.filter(p=>pageForProduct(p));
 })();
 if(cache.size>=100)cache.delete(cache.keys().next().value!);
 // Invalidated directly by invalidateInventoryCache; 30s cuts repeated full scans.
 cache.set(key,{expires:Date.now()+30_000,promise});promise.catch(()=>{if(cache.get(key)?.promise===promise)cache.delete(key);});return promise;
}

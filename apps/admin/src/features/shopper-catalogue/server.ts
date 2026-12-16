import 'server-only';
import {supabaseAdmin} from '@/lib/supabase/admin';
import {CATEGORY_PAGES,groupedDirectory,sidebarGroups,groupedMatches,type PageProduct} from '../../../../../packages/category-navigation/pages.cjs';
import {MAIN_HEADINGS,navigationKey} from '../../../../../packages/category-navigation/settings.cjs';
import type {CatalogueNavigation} from './types';
export async function readNavigationProducts():Promise<PageProduct[]>{
 const products:PageProduct[]=[];
 for(let offset=0;;offset+=500){const r=await supabaseAdmin.from('products')
  .select('id,name,category,price,original_price,is_veg,brand_name,image_url,sub_categories!inner(id,name,image_url,category_id,categories!inner(image_url,show_on_home,is_active))')
  .eq('approval_status','approved').eq('customer_visible',true).eq('preorder_enabled',false).is('quick_tab_key',null)
  .eq('sub_categories.is_active',true).eq('sub_categories.categories.is_active',true).order('id').range(offset,offset+499);
  if(r.error)throw Error('Could not load category products.');products.push(...r.data as unknown as PageProduct[]);if(r.data.length<500)return products;
 }
}
export function editorTree(products:PageProduct[],copy:Record<string,unknown>,revision:string|null):CatalogueNavigation{
 const custom=(kind:'category'|'sidebar',id:string)=>{const v=copy[navigationKey(kind,id,'image')];return typeof v==='string'?v:null;};
 return {revision,sections:groupedDirectory(products,copy).map(section=>{
  const categories=section.categories.map(category=>{const definition=CATEGORY_PAGES.find(p=>p.id===category.id)!;
   return {id:category.id,name:category.name,defaultName:definition.name,imageUrl:category.image_url,customImageUrl:custom('category',category.id),showOnHome:category.show_on_home,productCount:groupedMatches(products,category.id).length,
    groups:sidebarGroups(definition,products,copy).map(group=>({id:group.id,name:group.name,defaultName:definition.groups.find(g=>g.id===group.id)!.name,imageUrl:group.image_url,customImageUrl:custom('sidebar',group.id),showOnHome:true,productCount:group.item_count}))};
  });
  return {id:section.id,name:section.name,defaultName:MAIN_HEADINGS.find(s=>s.id===section.id)!.name,imageUrl:null,customImageUrl:null,showOnHome:section.show_on_home,productCount:categories.reduce((sum,c)=>sum+c.productCount,0),categories};
 })};
}
